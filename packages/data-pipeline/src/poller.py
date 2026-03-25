"""Battlelog Poller Worker.

Fetches battlelogs for player tags from the scheduler queue, deduplicates
matches, and pushes new matches to the Redis Stream for ingestion.
"""

import asyncio
import json
import time

import redis.asyncio as aioredis

from .clients.brawlstars import BrawlStarsClient, NotFoundError
from .config import PipelineSettings
from .db import Database
from .dedup import MatchDeduplicator, compute_match_id
from .monitoring import Timer, get_logger, metrics
from .scheduler import PollScheduler

logger = get_logger(__name__)


def _extract_player_tags(battle: dict) -> list[str]:
    """Extract all player tags from a battle entry."""
    tags: list[str] = []
    teams = battle.get("battle", {}).get("teams", [])
    for team in teams:
        for player in team:
            tag = player.get("tag", "")
            if tag:
                tags.append(tag)
    # Solo/duo showdown uses 'players' instead of 'teams'
    players = battle.get("battle", {}).get("players", [])
    for player in players:
        tag = player.get("tag", "")
        if tag:
            tags.append(tag)
    return tags


def _is_relevant_battle(battle: dict) -> bool:
    """Filter for battles we want to ingest (ranked 3v3 modes)."""
    battle_data = battle.get("battle", {})
    mode = battle_data.get("mode", "")
    battle_type = battle_data.get("type", "")

    # Skip solo/duo showdown — not relevant for draft
    if mode in ("soloShowdown", "duoShowdown"):
        return False

    # Skip friendly games
    if battle_type == "friendly":
        return False

    # Must have teams (3v3 or 5v5)
    teams = battle_data.get("teams", [])
    if len(teams) < 2:
        return False

    return True


class PollerWorker:
    """Polls player battlelogs and pushes new matches for ingestion."""

    def __init__(
        self,
        bs_client: BrawlStarsClient,
        scheduler: PollScheduler,
        dedup: MatchDeduplicator,
        redis: aioredis.Redis,
        db: Database,
        settings: PipelineSettings,
    ):
        self.client = bs_client
        self.scheduler = scheduler
        self.dedup = dedup
        self.redis = redis
        self.db = db
        self.settings = settings
        self._stop_event = asyncio.Event()

    def stop(self) -> None:
        """Signal this worker to stop."""
        self._stop_event.set()

    async def run(self) -> None:
        """Main polling loop."""
        logger.info("Poller worker started")

        while not self._stop_event.is_set():
            tags = await self.scheduler.dequeue_batch(self.settings.batch_size)

            if not tags:
                # No players due for polling — wait a bit
                try:
                    await asyncio.wait_for(self._stop_event.wait(), timeout=2.0)
                except asyncio.TimeoutError:
                    pass
                continue

            # Process players concurrently
            tasks = [self.process_player(tag) for tag in tags]
            results = await asyncio.gather(*tasks, return_exceptions=True)

            for tag, result in zip(tags, results):
                if isinstance(result, Exception):
                    logger.error("Error polling player", player_tag=tag, error=str(result))
                    metrics.increment("api_errors")

        logger.info("Poller worker stopped")

    async def process_player(self, player_tag: str) -> int:
        """Poll a single player's battlelog. Returns count of new matches found."""
        start = time.monotonic()
        new_matches = 0

        try:
            battles = await self.client.get_battlelog(player_tag)
        except NotFoundError:
            logger.warning("Player not found, removing from queue", player_tag=player_tag)
            await self.scheduler.remove(player_tag)
            return 0
        except Exception as e:
            logger.warning("Failed to fetch battlelog", player_tag=player_tag, error=str(e))
            metrics.increment("api_errors")
            raise

        metrics.increment("players_polled")

        for battle in battles:
            if not _is_relevant_battle(battle):
                continue

            # Extract match identity components
            battle_data = battle.get("battle", {})
            event = battle.get("event", {})
            battle_time = battle.get("battleTime", "")
            map_name = event.get("map", "")
            mode = event.get("mode", battle_data.get("mode", ""))
            player_tags = _extract_player_tags(battle)

            if not player_tags or not battle_time:
                continue

            # Compute deterministic match ID
            match_id = compute_match_id(player_tags, battle_time, map_name, mode)

            # Check dedup
            if await self.dedup.is_duplicate(match_id):
                continue

            # Mark as seen
            await self.dedup.mark_seen(match_id)

            # Push to Redis Stream for ingestion
            stream_data = {
                "match_id": match_id,
                "raw": json.dumps(battle),
                "source_player": player_tag,
            }
            await self.redis.xadd(self.settings.stream_name, stream_data)
            new_matches += 1

            # Discover new players from this battle
            for tag in player_tags:
                if tag != player_tag:
                    # Enqueue with tier 3 (discovered) — won't overwrite existing
                    await self.scheduler.enqueue(tag, tier=3)

        # Update player last seen
        await self.db.update_player_last_seen(player_tag)

        elapsed_ms = (time.monotonic() - start) * 1000
        metrics.timing("poll_latency", elapsed_ms)

        if new_matches > 0:
            logger.info(
                "Polled player",
                player_tag=player_tag,
                battles_fetched=len(battles),
                new_matches=new_matches,
                duration_ms=round(elapsed_ms, 1),
            )

        return new_matches
