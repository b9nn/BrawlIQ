# BrawlIQ — System Architecture

## Overview

BrawlIQ is composed of five subsystems that communicate through well-defined interfaces. The system is designed for independent scaling, fault isolation, and the ability to evolve each component without disrupting others.

```
                              ┌──────────────────────────┐
                              │     Next.js Frontend      │
                              │   (Vercel — Edge/CDN)     │
                              │                          │
                              │  /draft    — Draft UI     │
                              │  /meta     — Dashboard    │
                              │  /match    — Post-Match   │
                              │  /profile  — Player       │
                              └────────────┬─────────────┘
                                           │ HTTPS / WebSocket
                              ┌────────────▼─────────────┐
                              │      API Gateway          │
                              │   (AWS API Gateway)       │
                              │   Auth, Rate Limit, CORS  │
                              └──┬─────────────────┬─────┘
                                 │                 │
                   ┌─────────────▼───┐   ┌────────▼───────────┐
                   │  Node.js API     │   │  FastAPI ML Service │
                   │  (Fastify)       │   │  (Python)           │
                   │                  │   │                     │
                   │  - Auth/Users    │   │  - /predict/draft   │
                   │  - Meta API      │   │  - /predict/loadout │
                   │  - WebSocket     │   │  - /predict/enemy   │
                   │  - Player API    │   │  - /analyze/match   │
                   │  - Event Rotation│   │  - /explain/*       │
                   └──┬──────────┬───┘   └────┬───────────────┘
                      │          │             │
             ┌────────▼──┐  ┌───▼─────────────▼──┐
             │   Redis    │  │    PostgreSQL       │
             │            │  │                     │
             │  - Cache   │  │  - Matches          │
             │  - Bloom   │  │  - Players          │
             │  - Queue   │  │  - Meta Snapshots   │
             │  - PubSub  │  │  - Users            │
             │  - Sessions│  │  - ML Models        │
             └────────────┘  └────────────────────┘
                      │
             ┌────────▼──────────────────────────┐
             │    Data Collection Pipeline        │
             │    (Python Async Workers — ECS)    │
             │                                    │
             │  ┌─────────┐  ┌─────────────────┐ │
             │  │Scheduler│→ │ Poller Workers   │ │
             │  └─────────┘  └────────┬────────┘ │
             │                        │          │
             │               ┌────────▼────────┐ │
             │               │ Ingest Workers   │ │
             │               └─────────────────┘ │
             │                                    │
             │  ┌──────────────┐ ┌─────────────┐ │
             │  │Brawlify Sync │ │Meta Aggregator│ │
             │  └──────────────┘ └─────────────┘ │
             └────────────────────────────────────┘
```

---

## 1. Data Collection Pipeline

### Purpose
Continuously harvest ranked match data from the Brawl Stars API, deduplicate it, and store it in PostgreSQL for ML training and meta analysis.

### Core Challenge
The Brawl Stars API has no global match feed. We must poll individual player battlelogs (capped at 25 most recent battles) to discover matches. Rate limit is ~10 req/s per API key.

### Components

#### 1.1 Scheduler Service
Maintains a Redis sorted set (`poll_queue`) where each member is a player tag and the score is the next poll time. Players are assigned polling tiers:

| Tier | Who | Poll Interval | Priority |
|------|-----|---------------|----------|
| 1 | Registered BrawlIQ users | 2-3 min | Highest |
| 2 | Top ladder (Legendary+) | 5-10 min | High |
| 3 | Discovered players (opponents/teammates) | 30-60 min | Medium |
| 4 | Regional leaderboard | 2-4 hrs | Low |

The scheduler continuously pops player tags whose `next_poll_at` has passed and feeds them to poller workers.

#### 1.2 Poller Workers
Python asyncio workers (N instances, auto-scaled):
1. Receive player tag from queue
2. Call `GET /players/{tag}/battlelog` on Brawl Stars API
3. For each battle in the response:
   - Compute deterministic match ID: `SHA256(sorted(all_player_tags) + battle_time + map + mode)`
   - Check Redis Bloom filter — if seen, skip
   - If new, push raw battle data to the ingest queue (Redis Stream)
4. Re-enqueue the player tag with updated `next_poll_at`

#### 1.3 Ingest Workers
Consume from the Redis Stream ingest queue:
1. Parse and normalize the raw battle data
2. Filter: only process `battle.type == "ranked"` (and optionally `ladder` for broader training)
3. Extract structured match record: map, mode, both teams' brawlers + loadouts, result
4. Write to PostgreSQL `matches` and `match_players` tables
5. Discover new player tags from match participants → add to `players` table at Tier 3
6. Update player stats caches

#### 1.4 Brawlify Sync (Cron — every 6 hours)
Pulls from Brawlify API:
- Map database (images, metadata, environments)
- Game mode metadata
- Brawler images and assets

#### 1.5 Game File Parser (Manual/On-Patch)
Parses community-maintained game data CSVs for exact brawler stats:
- HP, damage, range, reload speed, projectile speed
- Star power effects, gadget effects, gear stats
- Stored in `brawlers` table with version tracking

#### 1.6 Meta Aggregator (Cron — hourly)
Computes aggregated meta statistics from recent match data:
1. Query matches from last 24h, 48h, and 7d windows
2. For each brawler × map × mode × rank tier:
   - Win rate, pick rate, match count
   - Pairwise synergy rates (with each teammate brawler)
   - Pairwise counter rates (against each enemy brawler)
3. Store snapshot in `meta_snapshots` table
4. Compare against previous snapshot — detect shifts exceeding thresholds
5. Generate `meta_alerts` for significant changes

### Rate Limit Budget (per API key, ~864K req/day)

| Purpose | Allocation | Requests/Day |
|---------|-----------|--------------|
| Battlelogs | 60% | ~518K |
| Player profiles | 20% | ~173K |
| Rotation/brawlers | 5% | ~43K |
| Reserve | 15% | ~130K |

To scale beyond one key: register additional API keys bound to different IPs (separate small cloud instances as proxy pollers).

### Deduplication Strategy
- **Primary:** Redis Bloom filter (`bf:seen_matches`) — O(1) lookups, ~1 byte per entry, <1% false positive rate
- **Secondary:** PostgreSQL unique constraint on `matches.match_id` as final safety net
- Expected dedup hit rate: ~50% (many matches appear in multiple players' battlelogs)

---

## 2. ML Models & Training Pipeline

### 2.1 Draft Recommender (Core Model)

**Problem:** Given map, mode, rank tier, allied picks (0-2), enemy picks (0-3) → rank all remaining brawlers by predicted win probability.

**Architecture: Factored Interaction Network**

```
Input Features
├── Map → MapEmbedding(32d)
├── Mode → OneHot(8d)
├── Rank Tier → TierEmbedding(8d)
├── Allied Brawlers (0-2) → BrawlerEmbedding(64d each) → AttentionPool → TeamEmbed(64d)
├── Enemy Brawlers (0-3) → BrawlerEmbedding(64d each) → AttentionPool → EnemyEmbed(64d)
└── Meta Context → MetaFeatures(5d)

For each candidate brawler C:
├── Synergy Score  = MLP(concat(C_embed, TeamEmbed))  → scalar
├── Counter Score  = MLP(concat(C_embed, EnemyEmbed)) → scalar
├── Map Fit Score  = MLP(concat(C_embed, MapEmbed))   → scalar
└── Fusion         = MLP(concat(synergy, counter, map_fit, meta, tier)) → win_probability

Output: All ~80 brawlers scored, masked for already-picked, ranked by win_prob
```

**Why factored?** Each sub-score (synergy, counter, map fit) is independently interpretable. This is the foundation of the explainability system — we can say "Crow scores high because: counter score against Piper = 0.72, synergy with your aggro comp = 0.68, map fit on Snake Prairie = 0.81."

**Training Data Construction:**
From each match, generate ~6 training examples by simulating partial draft states:
- (map, mode, [], [], brawler_A) → team_A_won?
- (map, mode, [A], [D], brawler_B) → team_A_won?
- (map, mode, [A, B], [D, E], brawler_C) → team_A_won?
- (and symmetric examples for team B)

**Loss:** Binary cross-entropy on win/loss prediction.

### 2.2 Loadout Optimizer

**Problem:** Given brawler + map + mode + team/enemy context → best (star power, gadget, gear1, gear2) combo.

**Architecture:** Lightweight MLP that scores each valid loadout combination.

```
Input: [BrawlerEmbed(64d), MapEmbed(32d), ModeOneHot(8d), TeamEmbed(64d), EnemyEmbed(64d)]
       → 3-layer MLP → win_prob for each loadout combo

For each brawler: enumerate all valid combos (~60 per brawler)
Score and rank by predicted win rate.
```

**Training:** Same match data, predict win/loss conditioned on exact loadout used. Filter to power level 9+ only.

### 2.3 Enemy Pick Predictor

**Problem:** Given map, mode, rank tier, enemy's current picks (1-2) → probability distribution over their next pick.

**Architecture:** Transformer-style sequence model.

```
Input: [MapEmbed, ModeOneHot, TierEmbed, EnemyPick1Embed, EnemyPick2Embed]
       → 2-layer Transformer (4 heads) → Softmax over all brawlers
```

**Training:** For every team of 3, create 3 examples: predict each member given the other two + context. Weight by recency.

**Personalization extension:** If enemy player tag is known and in our database, condition on their historical brawler preference distribution.

### 2.4 Post-Match Analyzer

**Architecture:** Rule engine augmented by model scores (NOT an LLM).

```python
class PostMatchAnalyzer:
    def analyze(self, match, player_tag):
        insights = []

        # 1. Re-run draft recommender at each pick slot
        #    Compare actual picks vs model's top recommendations
        #    Flag significant win-rate deltas

        # 2. Check loadout optimality for each player's brawler

        # 3. Identify unfavorable matchups (pairwise win rates < 40%)

        # 4. Evaluate team composition coherence
        #    (role balance, range coverage, objective potential)

        # 5. Personalized insights from player's historical data
        #    (struggling on this brawler? great on an alternative?)

        return sorted(insights, key=severity, reverse=True)
```

**Why not an LLM?** Cost ($0.01-0.10/request), latency (1-5s), and hallucination risk. The factored model produces exact, verifiable numbers. If natural-sounding text is needed later, an LLM can rephrase structured explanations, but the data must come from the model.

### 2.5 Personalization Layer

Not a separate model — a modifier on base predictions:

```
FinalScore = α × BaseModelScore + β × PersonalAdjustment + γ × RecencyBoost

Default weights: α=0.7, β=0.25, γ=0.05
```

**PersonalAdjustment:** `player_wr_on_brawler - global_avg_wr_on_brawler` (normalized), multiplied by confidence factor: `min(1.0, player_matches / 30)`.

**Confidence gating:** Below 10 matches on a brawler → personalization suppressed.

**Signals:**
- Per-brawler win rate (per map/mode if enough data)
- Brawler mastery (total matches played)
- Playstyle inference (aggro vs passive, from brawler class distribution)
- Streak awareness (suggest comfort picks during losing streaks)

### 2.6 Training Pipeline

```
Trigger (weekly / post-patch / manual)
  │
  ▼
Data Export Job (Postgres → Parquet on S3)
  │  Filters: last 30 days, ranked only, power 9+
  ▼
Training Job (GPU instance: g5.xlarge)
  │  1. Load data
  │  2. Feature engineering
  │  3. Train all models
  │  4. Evaluate on held-out set
  │  5. Compare vs current production model
  │  6. Save artifacts to S3
  ▼
Model Registry (S3 + ml_models table)
  │  Auto-promote if new > old by >1% accuracy
  ▼
FastAPI hot-reloads new model version
```

**Retraining schedule:**
- **Weekly:** Rolling 30-day window (captures meta drift)
- **Post-patch:** 72h after balance patch detected, retrain on post-patch data with transfer learning
- **Emergency:** Manual trigger for dramatic meta breaks

**Evaluation metrics:**
- Draft model: Top-1 accuracy, top-3 accuracy, win probability calibration
- Loadout model: Top-1 loadout accuracy, win rate lift vs random
- Enemy predictor: Top-1/top-3 accuracy, cross-entropy loss

---

## 3. Backend API

### 3.1 Node.js Service (Fastify)

Handles all user-facing I/O:

| Endpoint Group | Purpose |
|---|---|
| `POST /auth/*` | Registration, login, token refresh |
| `GET /users/me` | Current user profile |
| `POST /users/link-tag` | Link Brawl Stars player tag (with verification) |
| `GET /meta/dashboard` | Aggregated meta stats (cached) |
| `GET /meta/brawler/:id` | Individual brawler meta |
| `GET /meta/map/:id` | Map-specific meta |
| `GET /meta/alerts` | Recent meta shift alerts |
| `GET /rotation` | Current event rotation |
| `GET /player/:tag/stats` | Player stats summary |
| `GET /player/:tag/matches` | Match history |
| `WS /draft` | WebSocket for real-time draft assistance |

The `/draft` WebSocket proxies ML requests to FastAPI with circuit breaker pattern — if ML service is down, falls back to cached meta-based recommendations.

### 3.2 FastAPI ML Service

Serves model predictions:

| Endpoint | Input | Output |
|---|---|---|
| `POST /predict/draft` | map, mode, allies[], enemies[], player_tag? | Top-K brawlers + win_prob + reasons |
| `POST /predict/loadout` | brawler, map, mode, context | Ranked loadout combos + win deltas |
| `POST /predict/enemy` | map, mode, enemy_picks[], enemy_tag? | Probability distribution over brawlers |
| `POST /analyze/match` | match_id, player_tag | Coaching insights sorted by severity |

**Model loading:** Models loaded into memory at startup. Hot-swap via watching the `ml_models` table for new active versions.

**Inference target:** <100ms p99 latency using ONNX Runtime on CPU.

### 3.3 API Gateway (AWS API Gateway)

- JWT token validation
- Rate limiting (per-user and global)
- CORS configuration
- Request routing: `/api/ml/*` → FastAPI, all else → Node.js
- TLS termination

---

## 4. Frontend

### 4.1 Page Structure

```
/                    → Landing + quick draft tool (no login required)
/draft               → Full draft assistant (login for personalization)
/meta                → Meta dashboard (SSR for SEO)
/meta/brawler/[id]   → Brawler detail page
/meta/map/[id]       → Map-specific meta
/profile             → Linked player profile + stats
/match/[id]          → Post-match analysis view
/settings            → Preferences, notifications
```

### 4.2 Draft Assistant UI Flow

1. **Map selection** — auto-detected from current rotation, user can override
2. **Pick input** — step-by-step: "Your team picked X" / "Enemy picked Y" (tap brawler icons)
3. **Recommendations** — after each input, display top 5 picks:
   - Brawler icon + name
   - Predicted win probability (e.g., "64%")
   - Reasoning bullets (e.g., "Counters their Piper", "Synergizes with your Mortis")
   - Confidence indicator
4. **Enemy prediction** — sidebar showing "They'll likely pick Z next (72%)"
5. **Personalization toggle** — "Meta optimal" vs "Best for you" when they differ

### 4.3 Tech Decisions

| Concern | Choice | Rationale |
|---|---|---|
| Rendering | SSR for meta pages, CSR for draft | SEO for meta, interactivity for draft |
| State | Zustand | Lightweight, sufficient complexity |
| Server state | TanStack Query | Caching, refetching, optimistic updates |
| Charts | Recharts | Lightweight, React-native |
| Real-time | Socket.io | Reliable WebSocket with fallbacks |
| Styling | Tailwind CSS (dark theme) | Gaming aesthetic, fast iteration |
| Responsiveness | Mobile-first | Many players on phone |

---

## 5. Real-Time Meta Detection

### Hourly Aggregation
1. Query last 24h/48h/7d matches from Postgres
2. Compute per-brawler per-map per-mode per-tier: win rate, pick rate, synergy/counter matrices
3. Store in `meta_snapshots`
4. Compare against rolling 7-day average
5. Flag deviations > 3% win rate or 5% pick rate as meta shifts
6. Generate `meta_alerts`

### Balance Patch Detection
- Monitor community feeds for patch announcements
- On detection: increase Tier 2 polling frequency, flag for retraining after 72h
- Generate "Patch Impact Report" comparing before/after win rates

### Alert Delivery
- In-app notification banner on meta dashboard
- WebSocket push to connected clients
- Optional email digest (weekly meta summary)

---

## 6. Infrastructure

### AWS Services

| Service | Purpose | Sizing |
|---|---|---|
| RDS PostgreSQL 16 | Primary database | db.r6g.large (~$200/mo) |
| ElastiCache Redis 7 | Cache, queue, Bloom filter | cache.r6g.large (~$150/mo) |
| ECS Fargate | All services (Node, FastAPI, Pipeline workers) | 3 services (~$300/mo) |
| S3 | Model artifacts, training data, assets | ~$20/mo |
| API Gateway | Request routing, auth, rate limiting | Pay-per-request |
| CloudWatch | Logging | Pay-per-use |

### Deployment

| Component | Deploy Target |
|---|---|
| Frontend | Vercel (auto-deploy from main branch) |
| Node.js API | ECS Fargate (Docker) |
| FastAPI ML | ECS Fargate (Docker) |
| Pipeline workers | ECS Fargate (Docker, auto-scaled) |
| Training jobs | EC2 g5.xlarge Spot instances (ephemeral) |

### CI/CD (GitHub Actions)
- **On PR:** Lint, type check, unit tests
- **On merge to main:** Build Docker images → push to ECR → deploy to ECS
- **Frontend:** Vercel auto-deploys on push

### Monitoring Stack
- **Metrics:** Grafana + Prometheus (pipeline throughput, API latency, model accuracy)
- **Errors:** Sentry (frontend + backend)
- **Logs:** CloudWatch with structured JSON
- **Uptime:** Simple health checks on all services

---

## 7. Data Flow Diagrams

### Draft Recommendation Flow
```
User taps "Pick Brawler" in UI
  → WebSocket message to Node.js
    → HTTP POST to FastAPI /predict/draft
      → Load brawler embeddings, map embedding
      → Score all candidates through Factored Interaction Network
      → Apply personalization layer (if player linked)
      → Generate explanation from factored scores
    ← Return top-5 picks + probabilities + reasons
  ← WebSocket push to frontend
← UI updates with recommendations (target: <200ms total)
```

### Match Ingestion Flow
```
Scheduler pops player tag from Redis sorted set
  → Poller worker calls BS API /battlelog
    → For each battle:
      → Compute match_id hash
      → Check Bloom filter
      → If new: push to Redis Stream
        → Ingest worker parses & normalizes
        → Write to PostgreSQL (matches + match_players)
        → Discover new player tags → add to players table
        → Update player stats cache in Redis
```

### Meta Shift Detection Flow
```
Hourly cron triggers Meta Aggregator
  → Query recent matches from Postgres
  → Compute brawler stats per map/mode/tier
  → Store new meta_snapshot
  → Compare against 7-day rolling average
  → If deviation > threshold:
    → Insert meta_alert
    → Publish to Redis channel:meta_alerts
    → Connected WebSocket clients receive alert
    → Meta dashboard updates in real-time
```
