"""CLI entry point for the data pipeline.

Usage:
    python -m src                  # Run full pipeline
    python -m src --seed-only      # Seed leaderboard players only
    python -m src --sync-only      # Sync Brawlify data only
    python -m src --meta-only      # Run one meta aggregation cycle
"""

import argparse
import asyncio

from .runner import run_meta_only, run_pipeline, run_seed_only, run_sync_only


def main() -> None:
    parser = argparse.ArgumentParser(description="BrawlIQ Data Pipeline")
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--seed-only", action="store_true", help="Run leaderboard seeder only")
    group.add_argument("--sync-only", action="store_true", help="Run Brawlify sync only")
    group.add_argument("--meta-only", action="store_true", help="Run one meta aggregation cycle")
    args = parser.parse_args()

    if args.seed_only:
        asyncio.run(run_seed_only())
    elif args.sync_only:
        asyncio.run(run_sync_only())
    elif args.meta_only:
        asyncio.run(run_meta_only())
    else:
        asyncio.run(run_pipeline())


if __name__ == "__main__":
    main()
