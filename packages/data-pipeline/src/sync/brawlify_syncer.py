"""Brawlify Data Syncer.

Periodically syncs supplementary game data (brawlers, maps, events) from
the Brawlify API into PostgreSQL.
"""

import asyncio
from datetime import datetime, timezone

from ..clients.brawlify import BrawlifyClient
from ..db import Database
from ..monitoring import get_logger, metrics

logger = get_logger(__name__)


class BrawlifySyncer:
    """Syncs Brawlify metadata to the database on a schedule."""

    def __init__(self, client: BrawlifyClient, db: Database, interval: int = 3600):
        self.client = client
        self.db = db
        self.interval = interval
        self._stop_event = asyncio.Event()

    def stop(self) -> None:
        """Signal the syncer to stop."""
        self._stop_event.set()

    async def run(self) -> None:
        """Run the sync loop."""
        logger.info("Brawlify syncer started", interval_seconds=self.interval)

        # Initial sync immediately
        await self.sync_all()

        while not self._stop_event.is_set():
            try:
                await asyncio.wait_for(self._stop_event.wait(), timeout=self.interval)
                break  # stop_event was set
            except asyncio.TimeoutError:
                pass  # interval elapsed, time to sync

            await self.sync_all()

        logger.info("Brawlify syncer stopped")

    async def sync_all(self) -> None:
        """Run all sync operations."""
        await self.sync_brawlers()
        await self.sync_maps()
        await self.sync_events()
        logger.info("Brawlify sync complete")

    async def sync_brawlers(self) -> None:
        """Sync brawler data including star powers and gadgets."""
        try:
            brawlers = await self.client.get_brawlers()
        except Exception as e:
            logger.error("Failed to fetch brawlers from Brawlify", error=str(e))
            return

        count = 0
        for brawler in brawlers:
            await self.db.upsert_brawler(
                brawler_id=brawler.id,
                name=brawler.name,
                rarity=brawler.rarity,
                brawler_class=brawler.brawler_class,
                image_url=brawler.image_url,
            )

            # Sync star powers
            for sp in brawler.star_powers:
                sp_id = sp.get("id")
                sp_name = sp.get("name", "")
                if sp_id:
                    await self.db.upsert_star_power(
                        star_power_id=sp_id,
                        brawler_id=brawler.id,
                        name=sp_name,
                        description=sp.get("description"),
                    )

            # Sync gadgets
            for g in brawler.gadgets:
                g_id = g.get("id")
                g_name = g.get("name", "")
                if g_id:
                    await self.db.upsert_gadget(
                        gadget_id=g_id,
                        brawler_id=brawler.id,
                        name=g_name,
                        description=g.get("description"),
                    )

            count += 1

        metrics.increment("brawlify_brawlers_synced", count)
        logger.info("Synced brawlers", count=count)

    async def sync_maps(self) -> None:
        """Sync map data."""
        try:
            maps = await self.client.get_maps()
        except Exception as e:
            logger.error("Failed to fetch maps from Brawlify", error=str(e))
            return

        count = 0
        for m in maps:
            await self.db.upsert_map(
                name=m.name,
                mode=m.mode,
                image_url=m.image_url,
                environment=m.environment,
                is_active=not m.is_disabled,
            )
            count += 1

        metrics.increment("brawlify_maps_synced", count)
        logger.info("Synced maps", count=count)

    async def sync_events(self) -> None:
        """Sync current event rotation."""
        try:
            events = await self.client.get_events()
        except Exception as e:
            logger.error("Failed to fetch events from Brawlify", error=str(e))
            return

        count = 0
        for event in events:
            slot = event.get("slot", {})
            map_data = event.get("map", {})
            game_mode = map_data.get("gameMode", {})

            map_name = map_data.get("name", "")
            mode = game_mode.get("name", "")

            if not map_name or not mode:
                continue

            # Ensure the map exists
            map_id = await self.db.get_map_id(map_name, mode)
            if map_id is None:
                map_id = await self.db.upsert_map(
                    name=map_name,
                    mode=mode,
                    image_url=map_data.get("imageUrl"),
                    environment=map_data.get("environment", {}).get("name"),
                )

            # Parse times
            start_str = event.get("startTime", "")
            end_str = event.get("endTime", "")

            try:
                start_time = datetime.fromisoformat(start_str.replace("Z", "+00:00"))
                end_time = datetime.fromisoformat(end_str.replace("Z", "+00:00"))
            except (ValueError, AttributeError):
                continue

            slot_name = slot.get("name")
            is_ranked = "ranked" in mode.lower() if mode else False

            await self.db.upsert_event_rotation(
                mode=mode,
                map_id=map_id,
                start_time=start_time,
                end_time=end_time,
                slot_name=slot_name,
                is_ranked=is_ranked,
            )
            count += 1

        metrics.increment("brawlify_events_synced", count)
        logger.info("Synced events", count=count)
