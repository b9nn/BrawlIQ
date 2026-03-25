# BrawlIQ — Changelog

All notable changes to this project will be documented in this file.

Format: Each entry includes the date, a summary of changes, and the milestone they belong to.

---

## [0.5.0] - 2026-03-25

### Added — M4: Meta Dashboard Frontend
- Created `lib/api.ts` — fetch wrapper with `apiFetch<T>()` and `buildMetaUrl()` for API communication
- Created `lib/providers.tsx` — TanStack Query `QueryClientProvider` with 60s stale time, 2 retries
- Created `lib/stores/meta-filters.ts` — Zustand store for mode, rank tier, time window filter state
- Created `lib/hooks/use-meta.ts` — 4 TanStack Query hooks: `useMetaDashboard`, `useBrawlerDetail`, `useMapDetail`, `useMetaAlerts`
- Created `lib/hooks/use-meta-socket.ts` — Socket.io hook for real-time meta alert push notifications
- Created `lib/utils.ts` — `cn()` classname helper, `formatPercent`, `formatNumber`, `timeAgo`, `timeUntil` formatters
- Created 5 React Bits animated components: `SpotlightCard` (mouse-tracking glow), `GradientText`, `Aurora` (animated gradient background), `AnimatedList` (staggered entry), `StarBorder` (rotating conic gradient border for S-tier)
- Created 6 UI primitives: `PillNav` (animated tab group), `StatCard`, `TierBadge` (colored S/A/B/C/D/F), `TrendIndicator` (arrows), `LoadingSkeleton`, `ErrorState`
- Created `Navbar` — sticky top nav with mobile hamburger menu, active state via pathname
- Created `PageHeader` — gradient text title with subtitle and optional right slot
- Created `MetaDashboardClient` — main dashboard orchestrator with filter integration, tier list, rotation sidebar
- Created `TierListSection` — groups brawlers by tier (S→F) with gradient tier headers and `AnimatedList`
- Created `BrawlerTierCard` — `SpotlightCard` with win rate, pick rate, trend; S-tier wrapped in `StarBorder`
- Created `MetaFilterBar` — 3 `PillNav` groups for mode, rank tier, time window filters using `GAME_MODES` and `RANK_TIERS` constants
- Created `MetaAlertBanner` — dismissible banner with unread count, expandable alert list, real-time Socket.io updates
- Created `RotationSection` + `RotationSlotCard` — today's event rotation with best picks and countdown timers
- Created `ModeBreakdownChart` — Recharts horizontal `BarChart` with green/red coloring by win rate
- Created `WinRateTrendChart` — Recharts `LineChart` with gradient fill (placeholder for historical data)
- Created `SynergyCounterList` — two-column layout showing top 5 synergies and worst 5 counters
- Created `TopBrawlersTable` — sortable table by win rate, pick rate, matches with clickable brawler links
- Created `app/meta/layout.tsx` — meta section layout with `Aurora` animated background
- Created `app/meta/page.tsx` — SSR page with SEO metadata export
- Created `app/meta/brawler/[id]/page.tsx` — SSR with `generateMetadata` for dynamic brawler title/description
- Created `app/meta/brawler/[id]/BrawlerDetailClient.tsx` — hero + stat cards + mode breakdown chart + synergy/counter lists
- Created `app/meta/map/[id]/page.tsx` — SSR with `generateMetadata` for dynamic map title/description
- Created `app/meta/map/[id]/MapDetailClient.tsx` — hero + top brawlers table
- Added tier/trend CSS variables to `globals.css`: `--tier-s` through `--tier-f`, `--trend-rising/falling/stable`
- Added `DOM` lib to `tsconfig.json` for browser API types
- Added `@brawliq/shared` workspace dependency for shared types and constants

### Changed — M4: Backend Enhancements
- Updated `GET /api/v1/meta/dashboard` to accept `mode`, `rankTier`, `timeWindow` query params for filtered snapshots
- Added `mapId` to rotation response in `/dashboard` endpoint for frontend map linking
- Modified `app/layout.tsx` to wrap children with `Providers` (QueryClient) and `Navbar`

---

## [0.4.0] - 2026-03-25

### Added — M3: Meta Aggregation Engine
- Implemented `src/meta_aggregator.py` — hourly meta computation engine: win/pick rates per brawler x mode x map x rank tier, pairwise synergy matrices (teammate win rates), pairwise counter matrices (opponent win rates), tier list assignment (S/A/B/C/D/F), trend detection (rising/stable/falling)
- Implemented meta shift detection — compares 24h snapshots, generates alerts when win rate shifts >3% or pick rate shifts >5%, publishes alerts to Redis `meta_alerts` channel for real-time subscribers
- Added 9 meta DB methods to `src/db.py` — brawler stats aggregation query, total matches query, synergy/counter self-join queries, meta_snapshot CRUD, meta_alert CRUD
- Added Prisma client to `packages/api/src/index.ts` with type-safe `fastify.prisma` decoration
- Implemented `GET /api/v1/meta/dashboard` — full meta dashboard with tier list (enriched with brawler names), top alerts, current event rotation with best brawlers
- Implemented `GET /api/v1/meta/brawler/:id` — per-brawler stats with mode breakdown, synergies, counters, trend
- Implemented `GET /api/v1/meta/map/:id` — top brawlers for a map sorted by win rate
- Implemented `GET /api/v1/meta/alerts` — paginated alerts with `limit`, `offset`, `unreadOnly` query params
- Added `--meta-only` CLI flag for one-shot meta aggregation
- Added meta config settings: aggregation interval, shift thresholds, minimum match counts

---

## [0.3.0] - 2026-03-25

### Added — M2: Data Collection Pipeline
- Implemented `src/scheduler.py` — Redis sorted set priority queue with Lua atomic dequeue, 4-tier polling intervals (2.5m / 7.5m / 45m / 3h)
- Implemented `src/poller.py` — async polling workers that fetch battlelogs, deduplicate, push to Redis Stream, and discover new players via fan-out
- Implemented `src/ingest.py` — Redis Stream consumer with XREADGROUP, battle parsing/normalization, batch inserts to PostgreSQL
- Implemented `src/dedup.py` — match deduplication via Redis Bloom filter (`BF.ADD`/`BF.EXISTS`) with plain SET fallback, SHA256 match IDs from sorted player tags + battle_time + map + mode
- Implemented `src/db.py` — asyncpg connection pool wrapper with upsert/insert helpers for matches, match_players, players, brawlers, maps, event_rotation
- Implemented `src/seeder.py` — leaderboard seeding from global player rankings + per-brawler rankings
- Implemented `src/sync/brawlify_syncer.py` — periodic Brawlify data sync (brawlers with star powers/gadgets, maps, active event rotation)
- Implemented `src/monitoring.py` — structured logging via structlog (JSON in prod, console in dev) + in-process metrics (counters, gauges, timings with p50/p99)
- Implemented `src/runner.py` — pipeline orchestrator with graceful shutdown (SIGINT/SIGTERM), auto-seeding on first run
- Implemented `src/__main__.py` — CLI entry point: `python -m src` (full pipeline), `--seed-only`, `--sync-only`
- Updated `src/config.py` with M2 settings: consumer group, stream name, concurrency, pool sizes, bloom config, sync interval
- Added `structlog`, `redis[hiredis]` to requirements.txt

---

## [0.2.0] - 2026-03-24

### Added — M1: Foundation
- Turborepo monorepo with npm workspaces (apps/web, packages/api, packages/ml-service, packages/data-pipeline, packages/shared)
- Next.js 15 frontend scaffold with App Router, Tailwind CSS v4, dark theme landing page with feature cards
- Fastify backend scaffold with health check, stub routes for meta and player endpoints
- Prisma schema with 20 models: matches, match_players, players, player_brawler_stats, users, brawlers, star_powers, gadgets, gears, maps, event_rotation, seasons, meta_snapshots, meta_alerts, ml_models, ml_training_runs
- FastAPI ML service with stub prediction endpoints and full PyTorch model architectures (DraftRecommender with Factored Interaction Network, LoadoutOptimizer, EnemyPredictor with Transformer)
- Explainability engine generating human-readable reasons from factored model scores
- Production-ready Brawl Stars API client (aiohttp, token bucket rate limiter, exponential backoff, all endpoints)
- Production-ready Brawlify API client (typed dataclasses, maps/modes/brawlers/events)
- Shared TypeScript types and constants package
- GitHub Actions CI/CD (lint, type check, build on PR; Docker build on merge)
- Pulumi IaC for AWS (VPC, RDS PostgreSQL, ElastiCache Redis, S3 buckets, ECS Fargate)

---

## [0.1.0] - 2026-03-24

### Added — Project Inception (Pre-M1)
- Created project repository
- Created `docs/architecture.md` — full system architecture with diagrams, data flows, component design
- Created `docs/project-spec.md` — project goals, features, 12 milestones, success criteria, differentiation analysis
- Created `docs/changelog.md` — this file
- Created `CLAUDE.md` — project holy grail connecting all documentation and conventions
- Defined tech stack: Next.js + Fastify + FastAPI + PyTorch + PostgreSQL + Redis on AWS
- Defined ML model architectures: Draft Recommender (Factored Interaction Network), Loadout Optimizer, Enemy Predictor, Post-Match Analyzer
- Defined data pipeline architecture: priority-tiered polling, Bloom filter dedup, Redis Streams ingest
- Defined 12 milestones spanning ~20 weeks from foundation to launch
