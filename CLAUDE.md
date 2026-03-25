# BrawlIQ — CLAUDE.md

This is the holy grail file for BrawlIQ. It connects everything and serves as the single source of truth for project conventions, structure, and workflows.

---

## What Is BrawlIQ?

An AI-powered Brawl Stars ranked draft assistant. It recommends brawler picks with full explainability, optimizes loadouts, predicts enemy picks, coaches players post-match, and tracks the live meta — all personalized to the individual player.

**Repository:** https://github.com/b9nn/BrawlIQ

---

## Documentation Index

| Document | Purpose | Path |
|----------|---------|------|
| Architecture | System design, data flows, component interactions, DB schema, ML models | `docs/architecture.md` |
| Project Spec | Goals, features, milestones, success criteria, differentiation | `docs/project-spec.md` |
| Changelog | All changes ever made | `docs/changelog.md` |

---

## Project Structure (Target)

```
BrawlIQ/
├── CLAUDE.md                    # This file — the holy grail
├── docs/
│   ├── architecture.md          # System architecture
│   ├── project-spec.md          # Goals, features, milestones
│   └── changelog.md             # All changes
├── apps/
│   └── web/                     # Next.js frontend
│       ├── app/                  # App Router pages
│       │   ├── page.tsx          # Landing
│       │   ├── draft/            # Draft assistant
│       │   ├── meta/             # Meta dashboard
│       │   ├── match/            # Post-match analysis
│       │   ├── profile/          # Player profile
│       │   └── settings/         # User settings
│       ├── components/           # Shared React components
│       ├── lib/                  # Client utilities
│       └── public/               # Static assets
├── packages/
│   ├── api/                     # Node.js backend (Fastify)
│   │   ├── src/
│   │   │   ├── routes/           # API route handlers
│   │   │   ├── services/         # Business logic
│   │   │   ├── ws/               # WebSocket handlers
│   │   │   └── middleware/       # Auth, rate limiting
│   │   └── prisma/
│   │       └── schema.prisma     # Database schema
│   ├── ml-service/              # FastAPI ML serving
│   │   ├── src/
│   │   │   ├── models/           # Model architectures (PyTorch)
│   │   │   ├── serving/          # ONNX inference endpoints
│   │   │   ├── training/         # Training pipeline
│   │   │   ├── explain/          # Explainability engine
│   │   │   └── analyze/          # Post-match analyzer
│   │   └── configs/              # Model hyperparameters
│   ├── data-pipeline/           # Data collection system
│   │   ├── src/
│   │   │   ├── scheduler.py      # Polling scheduler
│   │   │   ├── poller.py         # Battlelog poller workers
│   │   │   ├── ingest.py         # Match ingest workers
│   │   │   ├── meta_aggregator.py# Meta snapshot computation
│   │   │   ├── sync/             # Brawlify sync, game file parser
│   │   │   └── clients/          # BS API + Brawlify API clients
│   │   └── configs/              # Pipeline configuration
│   └── shared/                  # Shared types, constants, utilities
│       ├── types/                # TypeScript types shared across packages
│       └── constants/            # Brawler IDs, mode names, etc.
├── infrastructure/
│   └── pulumi/                  # AWS infrastructure as code
│       ├── index.ts
│       ├── rds.ts
│       ├── redis.ts
│       ├── ecs.ts
│       └── s3.ts
├── .github/
│   └── workflows/               # CI/CD pipelines
│       ├── ci.yml                # Lint, test, type check on PR
│       └── deploy.yml            # Build + deploy on merge
├── turbo.json                   # Turborepo config
├── package.json                 # Root package.json
└── .env.example                 # Environment variable template
```

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 14+ (App Router), TypeScript, Tailwind CSS, Zustand, TanStack Query, Recharts, Socket.io |
| Backend API | Fastify (Node.js), TypeScript, Prisma ORM, NextAuth.js, Socket.io |
| ML Service | FastAPI (Python), PyTorch (training), ONNX Runtime (serving), MLflow |
| Data Pipeline | Python 3.11+, asyncio, aiohttp, Redis Streams |
| Database | PostgreSQL 16, Redis 7 |
| Cloud | AWS (ECS Fargate, RDS, ElastiCache, S3), Vercel (frontend) |
| IaC | Pulumi (TypeScript) |
| CI/CD | GitHub Actions |
| Monitoring | Grafana + Prometheus, Sentry, CloudWatch |

---

## Key Conventions

### Code Style
- **TypeScript:** Strict mode. No `any`. Prefer interfaces over types for objects.
- **Python:** Type hints everywhere. Black formatter. isort for imports.
- **Naming:** camelCase in TypeScript, snake_case in Python. PascalCase for React components and classes.
- **Imports:** Absolute imports in TypeScript (`@brawliq/shared/types`). Relative in Python within a package.

### Git
- **Branch naming:** `feat/description`, `fix/description`, `docs/description`
- **Commit messages:** Imperative mood, concise. Reference milestone if applicable. E.g., `Add poller worker with rate limiting (M2)`
- **PRs:** One feature or fix per PR. Reference milestone in title.

### Database
- **Migrations:** Via Prisma. Never edit the database directly.
- **Naming:** snake_case for tables and columns. Plural table names (`matches`, `players`).
- **Indexes:** Always index foreign keys and frequently filtered columns. Document why each index exists.

### ML Models
- **Versioning:** Semantic versioning (`draft-v1.2.3`). Tracked in `ml_models` table.
- **Artifacts:** Stored in S3 at `s3://brawliq-models/{model_type}/{version}/`.
- **Evaluation:** Every model must be evaluated on a held-out test set before promotion. Results stored in `ml_training_runs`.
- **Serving:** Always serve via ONNX Runtime for inference. PyTorch for training only.

### API Design
- **REST conventions:** `GET` for reads, `POST` for actions/predictions. JSON bodies.
- **Error responses:** `{ "error": "message", "code": "ERROR_CODE" }`
- **Pagination:** Cursor-based for lists.
- **Versioning:** URL prefix `/v1/`. Breaking changes → new version.

---

## Environment Variables

```bash
# Brawl Stars API
BRAWL_STARS_API_KEY=             # From developer.brawlstars.com

# Database
DATABASE_URL=                     # PostgreSQL connection string
REDIS_URL=                        # Redis connection string

# Auth
NEXTAUTH_SECRET=                  # Random secret for session encryption
NEXTAUTH_URL=                     # Base URL of the app

# AWS
AWS_REGION=
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
S3_MODELS_BUCKET=                 # Bucket for ML model artifacts
S3_DATA_BUCKET=                   # Bucket for training data exports

# ML Service
ML_SERVICE_URL=                   # Internal URL of FastAPI service
MODEL_INFERENCE_TIMEOUT_MS=100    # Max inference time

# Pipeline
PIPELINE_POLL_RATE_LIMIT=10      # Max BS API requests per second
PIPELINE_BLOOM_FILTER_SIZE=10000000  # Expected unique matches
```

---

## Data Sources

| Source | URL | What We Get | Auth |
|--------|-----|-------------|------|
| Brawl Stars API | `api.brawlstars.com/v1` | Player profiles, battlelogs, rankings, brawler data, rotation | API key (IP-locked) |
| Brawlify API | `brawlapi.com` | Map database, images, game mode metadata | None |
| Game file data mining | Community repos | Exact brawler stats (HP, damage, range, etc.) | None |

**API Limitations to always remember:**
- 25-battle cap per battlelog (no history beyond)
- No global match feed (must poll per player)
- No draft order or ban data (only final compositions)
- ~10 req/s rate limit per key
- No real-time stream (polling only)

---

## ML Models Overview

| Model | Input | Output | Architecture |
|-------|-------|--------|-------------|
| Draft Recommender | Map, mode, tier, allied picks, enemy picks | Brawler rankings + win prob + reasons | Factored Interaction Network with brawler embeddings |
| Loadout Optimizer | Brawler, map, mode, team context | Ranked loadout combos + win deltas | MLP scoring all valid combos |
| Enemy Predictor | Map, mode, tier, enemy's current picks | Probability distribution over brawlers | 2-layer Transformer (4 heads) |
| Post-Match Analyzer | Full match data | Coaching insights by severity | Rule engine + model rescoring |
| Personalization | Player history + base model scores | Adjusted scores for this specific player | Weighted blend (α=0.7 base, β=0.25 personal, γ=0.05 recency) |

---

## Current Status

**Milestone:** M4 Complete — M5 Next
**Phase:** Full meta dashboard frontend implemented with animated components, data visualizations, and real-time alerts. Ready for ML model training.

**Completed:**
- M1: Full monorepo, scaffolds, Prisma schema, API clients, CI/CD, Pulumi IaC
- M2: Polling scheduler, poller workers, match dedup (Bloom filter), ingest workers, leaderboard seeder, Brawlify syncer, pipeline orchestrator with CLI
- M3: Meta aggregator (hourly snapshots, win/pick rates, synergy/counter matrices, tier lists, shift detection), 4 REST API endpoints (dashboard, brawler, map, alerts)
- M4: Meta dashboard frontend (tier list with SpotlightCard/StarBorder animations, brawler detail with mode breakdown charts and synergy/counter lists, map detail with sortable brawler table, mode/rank/time filters, alert banner with Socket.io, event rotation with best picks, SSR + SEO, mobile-responsive)

**Next steps:**
1. M5: Core ML Models v1 — brawler embeddings, draft recommender (Factored Interaction Network), loadout optimizer (MLP), training pipeline, ONNX serving

---

## Commands

```bash
# Development (once set up)
npm run dev              # Start all services in dev mode
npm run dev:web          # Frontend only
npm run dev:api          # Backend API only

# Pipeline
cd packages/data-pipeline
python -m src              # Run full pipeline (poller + ingest + sync + meta)
python -m src --seed-only  # Seed leaderboard players only
python -m src --sync-only  # Sync Brawlify data only
python -m src --meta-only  # Run one meta aggregation cycle

# ML (once set up)
cd packages/ml-service
python -m src.training.train_draft    # Train draft model
python -m src.training.train_loadout  # Train loadout model
python -m src.training.train_enemy    # Train enemy predictor
uvicorn src.main:app --host 0.0.0.0   # Serve ML API

# Infrastructure
cd infrastructure/pulumi
pulumi up               # Deploy/update AWS resources

# Database
npx prisma migrate dev  # Run migrations (dev)
npx prisma migrate deploy  # Run migrations (prod)
npx prisma studio       # Visual database browser
```
