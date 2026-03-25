"""Leaderboard Seeder.

Seeds the polling queue with top players from global/regional leaderboards
and top brawler rankings. Designed to run at pipeline startup and periodically.
"""

from .clients.brawlstars import BrawlStarsClient, ApiError
from .db import Database
from .monitoring import get_logger, metrics
from .scheduler import PollScheduler

logger = get_logger(__name__)


class LeaderboardSeeder:
    """Seeds the player pool from leaderboards."""

    def __init__(
        self,
        bs_client: BrawlStarsClient,
        scheduler: PollScheduler,
        db: Database,
    ):
        self.client = bs_client
        self.scheduler = scheduler
        self.db = db

    async def seed(self, regions: list[str] | None = None) -> int:
        """Seed players from leaderboards. Returns total players seeded."""
        if regions is None:
            regions = ["global"]

        total = 0

        # Seed from player rankings per region
        for region in regions:
            count = await self._seed_player_rankings(region)
            total += count

        # Seed from top brawler rankings (global only, top brawlers)
        brawler_count = await self._seed_brawler_rankings()
        total += brawler_count

        logger.info("Seeding complete", total_players=total, regions=regions)
        return total

    async def _seed_player_rankings(self, region: str) -> int:
        """Seed from player leaderboard for a region."""
        try:
            rankings = await self.client.get_player_rankings(region)
        except ApiError as e:
            logger.error("Failed to fetch player rankings", region=region, error=str(e))
            return 0

        count = 0
        for entry in rankings:
            tag = entry.get("tag", "")
            name = entry.get("name", "")
            trophies = entry.get("trophies")

            if not tag:
                continue

            await self.db.upsert_player(
                player_tag=tag,
                name=name,
                trophies=trophies,
                poll_tier=2,  # Top ladder tier
            )
            await self.scheduler.enqueue(tag, tier=2)
            count += 1

        logger.info("Seeded player rankings", region=region, players=count)
        return count

    async def _seed_brawler_rankings(self) -> int:
        """Seed from top brawler rankings (discovers diverse player pool)."""
        try:
            brawlers = await self.client.get_brawlers()
        except ApiError as e:
            logger.error("Failed to fetch brawler list", error=str(e))
            return 0

        total = 0
        # Get rankings for each brawler
        for brawler in brawlers:
            brawler_id = brawler.get("id")
            if not brawler_id:
                continue

            try:
                rankings = await self.client.get_brawler_rankings(brawler_id)
            except ApiError as e:
                logger.warning(
                    "Failed to fetch brawler rankings",
                    brawler_id=brawler_id,
                    error=str(e),
                )
                continue

            count = 0
            for entry in rankings:
                tag = entry.get("tag", "")
                name = entry.get("name", "")
                trophies = entry.get("trophies")

                if not tag:
                    continue

                await self.db.upsert_player(
                    player_tag=tag,
                    name=name,
                    trophies=trophies,
                    poll_tier=2,
                )
                await self.scheduler.enqueue(tag, tier=2)
                count += 1

            total += count

        logger.info("Seeded brawler rankings", brawlers_checked=len(brawlers), players=total)
        return total
