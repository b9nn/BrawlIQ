# BrawlIQ — Project Specification

## Vision

BrawlIQ is the most intelligent Brawl Stars draft assistant on the market. It combines machine learning, real-time meta tracking, and deep personalization to give ranked players a decisive edge. No other tool explains *why* you should pick a brawler, predicts what your enemy will pick, coaches you after the match, and adapts to *your* specific strengths — BrawlIQ does all of it.

---

## Goals

### G1: Win More Ranked Games
The primary goal. Every feature exists to increase the user's ranked win rate. Success metric: users who follow BrawlIQ recommendations win measurably more than those who don't.

### G2: Explain, Don't Just Recommend
Every recommendation comes with human-readable reasoning. "Pick Crow — counters their Piper (68% WR in matchup), synergizes with your aggro comp, dominates this open map." This builds trust, teaches game sense, and differentiates BrawlIQ from stat-table tools.

### G3: Know the Player
Personalize everything to the individual player's history, mastery, and playstyle. A recommendation that's objectively optimal but that the player can't execute is worthless. BrawlIQ should say "Crow is meta here, but *you* perform better with Leon on this map."

### G4: See the Meta Before Others
Detect meta shifts within hours of balance patches. Surface trending and falling brawlers before the community consensus forms. Players who adapt fastest climb fastest.

### G5: Continuous Learning
The system gets smarter over time. More data → better embeddings → better predictions. Balance patches trigger automatic retraining. The ML moat widens as the dataset grows.

---

## Features

### F1: Draft Recommender
- Input the current draft state (map, mode, your picks, enemy picks)
- Get top 5 brawler recommendations ranked by predicted win probability
- Each recommendation includes full reasoning (counters, synergies, map fit)
- Updates in real-time as picks are entered
- Works with partial information (0 picks through 5 picks entered)

### F2: Loadout Optimizer
- For any brawler pick, recommend the optimal star power, gadget, and gear combination
- Context-aware: considers the specific map, mode, and team compositions
- Shows win rate delta vs. alternative loadouts ("Shield Gear +3.2% WR over Damage Gear here")

### F3: Enemy Pick Prediction
- Predict what the enemy team is likely to pick next
- Based on current meta, map, mode, and their existing picks
- Enhanced when enemy player tag is known (uses their historical preferences)
- Displayed alongside draft recommendations so players can counter-draft proactively

### F4: Post-Match Analysis
- After any match, get a detailed breakdown of what could have been different
- Draft review: "You picked X, but Y would have had +7% higher win probability"
- Loadout review: "Suboptimal gear choice cost ~2% win rate"
- Matchup analysis: "Your Mortis vs their Shelly was a 38% matchup — avoid this"
- Comp analysis: "Your team lacked range coverage for this map's open lanes"
- Improvement tracking: "Your draft accuracy improved 12% this month"

### F5: Personalized Recommendations
- Link your Brawl Stars player tag to get personalized picks
- Factors in your per-brawler win rates, mastery levels, and playstyle
- "Best for you" vs "Meta optimal" toggle when they differ
- Comfort pick suggestions during losing streaks
- Cold start: immediate battlelog fetch + onboarding questionnaire

### F6: Live Meta Dashboard
- Global brawler tier list updated hourly
- Per-brawler detail: win rate trends, best/worst maps, top synergies, worst matchups
- Per-map detail: best brawlers, common comps, win rate by rank tier
- Filters: mode, rank tier, time window (24h, 7d, 30d)
- Trend charts showing win rate over time
- Balance patch impact reports

### F7: Meta Shift Alerts
- Automatic detection when a brawler's win rate or pick rate shifts significantly
- In-app notification banners
- Real-time push via WebSocket
- "Crow win rate up 4.2% on Gem Grab maps after patch — now S-tier on Snake Prairie"

### F8: Event Rotation Integration
- Show current ranked map rotation
- "Best picks for today's maps" — quick recommendations without entering a draft
- Historical rotation tracking

---

## Non-Goals (Explicitly Out of Scope)

- **Squad/team optimization** — Solo player focus only. No 3-stack draft optimization.
- **In-game overlay** — Web app only. No screen reading or game client integration.
- **Gameplay coaching** — BrawlIQ coaches on *strategy* (what to pick), not *mechanics* (how to aim).
- **Social features** — No friends list, no team finder, no chat.
- **Monetization (at launch)** — Focus on product quality first. Monetization planned post-launch.
- **Other game modes** — Ranked is the priority. Other modes may be added later.

---

## Success Criteria

| Metric | Target | How Measured |
|--------|--------|-------------|
| Draft model top-3 accuracy | >60% | Held-out match evaluation |
| Win probability calibration | <5% error | Predicted 60% → actual ~57-63% |
| Recommendation latency | <200ms p99 | End-to-end, user tap to UI update |
| Data pipeline throughput | >250K matches/day | Pipeline monitoring |
| Meta shift detection | <6 hours after patch | Time from patch to first alert |
| User retention (7-day) | >40% | Analytics |
| Recommendation follow rate | >30% | Track if users pick what BrawlIQ suggests |
| Win rate lift | >3% for followers | Compare followers vs. non-followers |

---

## User Personas

### Competitive Climber
- Rank: Diamond to Masters
- Plays 10-20 ranked games daily
- Wants to climb efficiently, cares deeply about draft
- Uses BrawlIQ before every ranked session to check meta, during draft for picks

### Casual Competitor
- Rank: Gold to Diamond
- Plays 3-5 ranked games daily
- Knows the game but doesn't track meta closely
- Uses BrawlIQ to quickly see "what's good on this map" and follows recommendations

### Meta Analyst
- May or may not play actively
- Fascinated by the data: win rates, trends, patch impacts
- Uses the meta dashboard extensively, shares insights with community
- Drives word-of-mouth growth

---

## Differentiation

| Capability | BrawlIQ | Brawl Time Ninja | Brawlify | BrawlStats |
|-----------|---------|-----------------|----------|------------|
| ML-powered draft recommendations | Yes | No | No | No |
| Full explainability per pick | Yes | No | No | No |
| Personalized to player history | Yes | No | No | Basic |
| Enemy pick prediction | Yes | No | No | No |
| Post-match coaching | Yes | No | No | No |
| Context-aware loadout optimizer | Yes | Static tables | No | No |
| Real-time meta shift detection | Yes | Delayed | No | No |
| Unified platform | Yes | Stats only | Info only | Stats only |

**Competitive moat:**
1. **Data flywheel** — More users → more linked tags → more polling → more match data → better models → more users
2. **ML models** — Cannot be trivially replicated. Require months of data and engineering.
3. **Personalization lock-in** — Players invest by linking tags. Their recommendation quality improves over time, creating switching cost.

---

## Milestones

### M1: Foundation (Weeks 1-2) — COMPLETE
**Goal:** Deployable infrastructure and project skeleton.

- [x] Monorepo setup with Turborepo (apps/web, packages/api, packages/ml-service, packages/data-pipeline)
- [x] AWS infrastructure via Pulumi (VPC, RDS PostgreSQL, ElastiCache Redis, S3, ECR, ECS cluster)
- [x] CI/CD pipeline (GitHub Actions: lint, test, build, deploy)
- [x] Database schema and migrations (Prisma)
- [x] Brawl Stars API client library (TypeScript + Python) with rate limiting, retry, error handling
- [x] Brawlify API client
- [x] Next.js scaffold with authentication (NextAuth.js)
- [x] Basic project landing page

**Exit criteria:** `npm run dev` starts the frontend. Infrastructure provisioned. API clients return data from BS API.

### M2: Data Collection Pipeline (Weeks 3-5) — COMPLETE
**Goal:** Continuously ingest ranked match data at scale.

- [x] Player polling scheduler (Redis sorted set + priority tiers)
- [x] Async poller workers (Python, aiohttp)
- [x] Match deduplication (Redis Bloom filter)
- [x] Ingest workers (parse, normalize, write to Postgres)
- [x] Player discovery (extract new tags from match participants)
- [x] Seed initial player pool (~15K tags from global + regional leaderboards)
- [x] Pipeline health monitoring (structured logging + in-process metrics)
- [x] Brawlify sync cron job (maps, modes, brawler assets)
- [ ] Game file data parser for brawler stats (deferred — not critical for pipeline operation)

**Exit criteria:** Pipeline running 24/7, ingesting >50K ranked matches/day, growing player pool automatically.

### M3: Meta Aggregation Engine (Weeks 5-6) — COMPLETE
**Goal:** Compute and store meta statistics from match data.

- [x] Hourly meta snapshot computation job
- [x] Win rate, pick rate per brawler × map × mode × rank tier
- [x] Pairwise synergy and counter matrices
- [x] Meta shift detection algorithm (threshold-based: >3% win rate, >5% pick rate)
- [x] Meta alert generation and storage (+ Redis Pub/Sub for real-time)
- [x] REST API endpoints for meta data (`/meta/dashboard`, `/meta/brawler/:id`, `/meta/map/:id`, `/meta/alerts`)

**Exit criteria:** Meta snapshots updating hourly. Shift detection working on historical data. API returns structured meta stats.

### M4: Meta Dashboard Frontend (Weeks 6-8) — COMPLETE
**Goal:** First user-facing product — a best-in-class meta dashboard.

- [x] Global tier list page (brawlers ranked by win rate, filterable)
- [x] Brawler detail page (win rate trend chart, best/worst maps, top synergies, worst counters)
- [x] Map detail page (best brawlers, common comps, win rate by tier)
- [x] Mode filter, rank tier filter, time window selector
- [x] Recharts trend visualizations
- [x] Meta alert notification banner
- [x] Current event rotation display with "best picks for today's maps"
- [x] SEO optimization (SSR, meta tags, structured data)
- [x] Mobile-responsive layout

**Exit criteria:** Dashboard live on Vercel. Useful standalone product. Drives initial organic traffic.

### M5: Core ML Models v1 (Weeks 7-10)
**Goal:** Train and serve the draft recommender and loadout optimizer.

- [ ] Shared brawler embedding layer (64d, pre-trained on match outcomes)
- [ ] Draft recommender model (Factored Interaction Network)
- [ ] Loadout optimizer model (MLP over loadout combos)
- [ ] Training pipeline: Postgres → Parquet → S3 → GPU training → evaluation → model registry
- [ ] First training run (requires ≥500K ranked matches accumulated)
- [ ] Offline evaluation: top-1/top-3 accuracy, calibration plots
- [ ] FastAPI serving layer with ONNX Runtime inference
- [ ] Model version management and hot-swap

**Exit criteria:** Models trained, evaluated, and serving predictions <100ms. Draft model top-3 accuracy >50%.

### M6: Draft Assistant UI (Weeks 9-12)
**Goal:** The core product — interactive draft assistant.

- [ ] Draft page with map auto-detection from current rotation
- [ ] Step-by-step pick input (tap brawler icons for "my team" / "enemy team")
- [ ] Top 5 recommendations panel with win probabilities
- [ ] Explainability panel: reasoning bullets per recommendation
- [ ] WebSocket connection for sub-200ms response time
- [ ] Brawler search/filter in pick selector
- [ ] Draft state undo/reset
- [ ] Mobile-responsive (usable on phone during draft)
- [ ] Fallback mode: meta-based recommendations when ML service unavailable

**Exit criteria:** End-to-end draft flow working. User can input picks and receive explained recommendations in <200ms.

### M7: Enemy Prediction (Weeks 11-13)
**Goal:** Predict enemy team's likely picks.

- [ ] Enemy pick predictor model (Transformer, 2 layers)
- [ ] Training on held-out team member prediction
- [ ] Integration into draft UI sidebar
- [ ] Counter-draft recommendations (adjust your picks based on predicted enemy)
- [ ] Confidence display ("72% likely to pick Piper")

**Exit criteria:** Enemy predictor serving in draft UI. Top-3 prediction accuracy >40%.

### M8: Personalization (Weeks 12-14)
**Goal:** Tailor all recommendations to individual players.

- [ ] Player tag linking flow with ownership verification
- [ ] Player profile page (your brawler stats, win rates, match history)
- [ ] Personalization layer: adjust scores based on player data
- [ ] "Best for you" vs "Meta optimal" display when they diverge
- [ ] Comfort pick detection during losing streaks
- [ ] Cold start handling (immediate battlelog fetch + optional onboarding survey)
- [ ] Increase polling priority for linked users (Tier 1)

**Exit criteria:** Linked players see personalized recommendations that differ meaningfully from generic ones.

### M9: Post-Match Analysis (Weeks 14-16)
**Goal:** Coach players on what they could have done differently.

- [ ] Post-match analysis engine (rule engine + model rescoring)
- [ ] Match history page with analysis summary cards
- [ ] Detailed match analysis view:
  - Draft review (actual vs recommended picks with win rate deltas)
  - Loadout review (optimal vs actual)
  - Matchup matrix (pairwise win rates for all 3v3 matchups)
  - Composition analysis (role balance, range coverage)
- [ ] Personalized coaching insights ("Your Mortis win rate is 42% — consider alternatives")
- [ ] Improvement tracking ("Your draft accuracy improved 12% this month")

**Exit criteria:** Post-match analysis available for all tracked matches. Insights are accurate and actionable.

### M10: Model Quality & Automation (Weeks 15-17)
**Goal:** Production-grade ML with automated retraining.

- [ ] Retrain all models on full dataset (target: 5M+ matches)
- [ ] Balance patch detection (monitor community feeds)
- [ ] Automated post-patch retraining pipeline (trigger 72h after patch)
- [ ] Personalization weight tuning based on user outcome data
- [ ] Explainability text improvements (more specific, more natural)
- [ ] A/B testing framework for model variants
- [ ] Inference optimization: <100ms p99
- [ ] Model monitoring: track prediction accuracy in production

**Exit criteria:** Automated retraining running. Model accuracy improved. A/B framework operational.

### M11: Polish & Hardening (Weeks 17-19)
**Goal:** Production-ready reliability and performance.

- [ ] Load testing (k6) and bottleneck resolution
- [ ] Graceful degradation (ML down → cached meta fallback)
- [ ] CDN configuration for static assets
- [ ] SEO for all public pages
- [ ] Analytics integration (PostHog: user flows, feature usage, retention)
- [ ] Rate limiting for all endpoints
- [ ] Security audit (OWASP top 10, auth bypass, injection)
- [ ] Error boundary and error pages
- [ ] Accessibility basics (keyboard nav, screen reader labels)

**Exit criteria:** System handles 10x expected load. No critical security issues. Analytics tracking all key events.

### M12: Launch (Weeks 19-20+)
**Goal:** Ship to real users and iterate.

- [ ] Beta launch to targeted communities:
  - r/BrawlStarsCompetitive
  - Brawl Stars Discord servers
  - Content creator partnerships
- [ ] Feedback collection (in-app feedback widget + community channels)
- [ ] Rapid iteration on top feedback items
- [ ] Automated meta reports after balance patches (shareable content)
- [ ] Public launch announcement
- [ ] Plan roadmap for post-launch features

**Exit criteria:** Public product with active users. Feedback loop established. Growth trajectory started.

---

## Future Roadmap (Post-Launch)

- **Squad Mode** — Link 3 teammates, optimize draft across all three players' strengths
- **Tournament Mode** — Best-of-3/5 draft analysis for competitive play
- **Discord Bot** — Lightweight draft assistant accessible from Discord
- **Public API** — Let third-party tools and bots use BrawlIQ predictions
- **Content Creator Tools** — Embeddable widgets, auto-generated tier list images
- **Monetization** — Pro tier with faster personalization, deeper analysis, priority data collection
- **Other Modes** — Extend models to Club League, Power League, Challenges
