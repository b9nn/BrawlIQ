"""Match Ingest Worker.

Consumes raw match data from the Redis Stream, parses and normalizes it,
and writes to PostgreSQL.
"""

import asyncio
import json
from datetime import datetime, timezone

import redis.asyncio as aioredis

from .config import PipelineSettings
from .db import Database
from .monitoring import get_logger, metrics

logger = get_logger(__name__)

# Trophy ranges for rank tier classification
RANK_TIERS = [
    (0, 499, "bronze"),
    (500, 999, "silver"),
    (1000, 1499, "gold"),
    (1500, 1999, "diamond"),
    (2000, 2499, "mythic"),
    (2500, float("inf"), "legendary"),
]


def _determine_rank_tier(avg_trophies: float | None) -> str | None:
    """Determine rank tier from average brawler trophies."""
    if avg_trophies is None:
        return None
    for low, high, tier in RANK_TIERS:
        if low <= avg_trophies <= high:
            return tier
    return None


def _parse_battle_time(battle_time_str: str) -> datetime:
    """Parse the battleTime string from the API.

    Format: "20240315T120000.000Z"
    """
    # Remove milliseconds and Z for parsing
    clean = battle_time_str.replace(".000Z", "").replace("Z", "")
    try:
        return datetime.strptime(clean, "%Y%m%dT%H%M%S").replace(tzinfo=timezone.utc)
    except ValueError:
        return datetime.now(timezone.utc)


def _parse_battle(match_id: str, raw: dict) -> tuple[dict, list[dict]] | None:
    """Parse a raw battle JSON into match + players dicts.

    Returns None if the battle should be skipped.
    """
    battle_data = raw.get("battle", {})
    event = raw.get("event", {})

    mode = event.get("mode", battle_data.get("mode", ""))
    map_name = event.get("map", "")
    battle_time_str = raw.get("battleTime", "")

    # Must have teams for draft-relevant matches
    teams = battle_data.get("teams", [])
    if len(teams) < 2:
        return None

    # Skip showdown
    if mode in ("soloShowdown", "duoShowdown"):
        return None

    # Skip friendly
    if battle_data.get("type") == "friendly":
        return None

    battle_time = _parse_battle_time(battle_time_str)

    # Determine winner using starPlayer
    star_player_tag = battle_data.get("starPlayer", {}).get("tag", "")
    result = battle_data.get("result", "")

    # Build player list and determine teams
    all_players: list[dict] = []
    team_a_brawlers: list[str] = []
    team_b_brawlers: list[str] = []
    trophy_values: list[int] = []

    for team_idx, team in enumerate(teams[:2]):  # Only first 2 teams
        team_label = "A" if team_idx == 0 else "B"
        for player in team:
            tag = player.get("tag", "")
            brawler = player.get("brawler", {})
            brawler_name = brawler.get("name", "")

            # Extract loadout
            star_powers = brawler.get("starPowers", [])
            gadgets = brawler.get("gadgets", [])
            gears = brawler.get("gears", [])

            player_data = {
                "player_tag": tag,
                "brawler_id": brawler.get("id", 0),
                "brawler_name": brawler_name,
                "brawler_power": brawler.get("power"),
                "brawler_trophies": brawler.get("trophies"),
                "star_power_id": star_powers[0].get("id") if star_powers else None,
                "gadget_id": gadgets[0].get("id") if gadgets else None,
                "gear_1_id": gears[0].get("id") if len(gears) > 0 else None,
                "gear_2_id": gears[1].get("id") if len(gears) > 1 else None,
                "team": team_label,
                "is_star_player": tag == star_player_tag,
            }
            all_players.append(player_data)

            if team_label == "A":
                team_a_brawlers.append(brawler_name)
            else:
                team_b_brawlers.append(brawler_name)

            if brawler.get("trophies") is not None:
                trophy_values.append(brawler["trophies"])

    if not all_players:
        return None

    # Determine who won
    # Primary: starPlayer's team wins
    # Fallback: result field from the perspective of the first team
    team_a_won = True  # default
    if star_player_tag:
        star_in_a = any(p["player_tag"] == star_player_tag and p["team"] == "A" for p in all_players)
        team_a_won = star_in_a
    elif result == "defeat":
        team_a_won = False

    # Trophy range and rank tier
    avg_trophies = sum(trophy_values) / len(trophy_values) if trophy_values else None
    trophy_min = min(trophy_values) if trophy_values else None
    trophy_max = max(trophy_values) if trophy_values else None
    rank_tier = _determine_rank_tier(avg_trophies)

    match_data = {
        "match_id": match_id,
        "battle_time": battle_time,
        "mode": mode,
        "map_name": map_name,
        "map_id": event.get("id"),
        "duration_seconds": battle_data.get("duration"),
        "match_type": battle_data.get("type", "ranked"),
        "trophy_range_min": trophy_min,
        "trophy_range_max": trophy_max,
        "rank_tier": rank_tier,
        "team_a_brawlers": team_a_brawlers,
        "team_b_brawlers": team_b_brawlers,
        "team_a_won": team_a_won,
    }

    return match_data, all_players


class IngestWorker:
    """Processes raw match data from Redis Stream and writes to the database."""

    def __init__(
        self,
        redis: aioredis.Redis,
        db: Database,
        settings: PipelineSettings,
    ):
        self.redis = redis
        self.db = db
        self.settings = settings
        self._stop_event = asyncio.Event()
        self._consumer_name = f"ingest-{id(self)}"

    def stop(self) -> None:
        """Signal this worker to stop."""
        self._stop_event.set()

    async def _ensure_consumer_group(self) -> None:
        """Create the consumer group if it doesn't exist."""
        try:
            await self.redis.xgroup_create(
                self.settings.stream_name,
                self.settings.consumer_group,
                id="0",
                mkstream=True,
            )
        except aioredis.ResponseError as e:
            if "BUSYGROUP" not in str(e):
                raise

    async def run(self) -> None:
        """Main ingest loop consuming from Redis Stream."""
        await self._ensure_consumer_group()
        logger.info("Ingest worker started", consumer=self._consumer_name)

        batch: list[tuple[dict, list[dict]]] = []
        pending_ids: list[bytes] = []

        while not self._stop_event.is_set():
            try:
                # Read from stream with 2s block timeout
                messages = await self.redis.xreadgroup(
                    self.settings.consumer_group,
                    self._consumer_name,
                    {self.settings.stream_name: ">"},
                    count=50,
                    block=2000,
                )
            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error("Error reading from stream", error=str(e))
                await asyncio.sleep(1)
                continue

            if not messages:
                # Flush any accumulated batch
                if batch:
                    await self._flush_batch(batch, pending_ids)
                    batch = []
                    pending_ids = []
                continue

            for stream_name, stream_messages in messages:
                for msg_id, fields in stream_messages:
                    raw_json = fields.get(b"raw") or fields.get("raw")
                    match_id = fields.get(b"match_id") or fields.get("match_id")

                    if isinstance(raw_json, bytes):
                        raw_json = raw_json.decode()
                    if isinstance(match_id, bytes):
                        match_id = match_id.decode()

                    if not raw_json or not match_id:
                        # Ack malformed messages
                        await self.redis.xack(
                            self.settings.stream_name, self.settings.consumer_group, msg_id
                        )
                        continue

                    try:
                        raw = json.loads(raw_json)
                    except json.JSONDecodeError:
                        logger.warning("Malformed JSON in stream", match_id=match_id)
                        await self.redis.xack(
                            self.settings.stream_name, self.settings.consumer_group, msg_id
                        )
                        continue

                    result = _parse_battle(match_id, raw)
                    if result is None:
                        # Not a relevant battle type
                        await self.redis.xack(
                            self.settings.stream_name, self.settings.consumer_group, msg_id
                        )
                        continue

                    match_data, players = result
                    batch.append((match_data, players))
                    pending_ids.append(msg_id)

                    # Flush when batch is full
                    if len(batch) >= 50:
                        await self._flush_batch(batch, pending_ids)
                        batch = []
                        pending_ids = []

        # Final flush on shutdown
        if batch:
            await self._flush_batch(batch, pending_ids)

        logger.info("Ingest worker stopped")

    async def _flush_batch(
        self, batch: list[tuple[dict, list[dict]]], msg_ids: list[bytes]
    ) -> None:
        """Write a batch of matches to the database and ACK them."""
        try:
            inserted = await self.db.insert_matches_bulk(batch)
            metrics.increment("matches_ingested", inserted)

            # ACK all messages in the batch
            if msg_ids:
                await self.redis.xack(
                    self.settings.stream_name, self.settings.consumer_group, *msg_ids
                )

            if inserted > 0:
                logger.info("Ingested batch", inserted=inserted, total_in_batch=len(batch))

        except Exception as e:
            logger.error("Failed to ingest batch", error=str(e), batch_size=len(batch))
            # Don't ACK — messages will be redelivered

    async def process_match(self, raw_match: dict) -> bool:
        """Parse, normalize, and store a single match. Returns True if stored."""
        match_id = raw_match.get("match_id", "unknown")
        result = _parse_battle(match_id, raw_match)
        if result is None:
            return False

        match_data, players = result
        return await self.db.insert_match(match_data, players)
