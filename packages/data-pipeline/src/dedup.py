"""Match deduplication using Redis Bloom filter with SET fallback."""

import hashlib
import json

import redis.asyncio as aioredis

from .monitoring import get_logger, metrics

logger = get_logger(__name__)

BLOOM_KEY = "brawliq:match_bloom"
SET_KEY = "brawliq:match_seen"


def compute_match_id(player_tags: list[str], battle_time: str, map_name: str, mode: str) -> str:
    """Compute a deterministic match ID from battle components.

    Uses SHA256 of sorted player tags + battle_time + map + mode so the same
    match produces the same ID regardless of which player's battlelog it came from.
    """
    canonical = json.dumps(
        {
            "players": sorted(player_tags),
            "time": battle_time,
            "map": map_name,
            "mode": mode,
        },
        sort_keys=True,
    )
    return hashlib.sha256(canonical.encode()).hexdigest()


class MatchDeduplicator:
    """Deduplicates matches using Redis.

    Tries Redis Bloom filter first (memory-efficient, probabilistic).
    Falls back to a plain Redis SET if the RedisBloom module is not loaded.
    """

    def __init__(self, redis: aioredis.Redis, bloom_size: int = 10_000_000, fp_rate: float = 0.001):
        self._redis = redis
        self._bloom_size = bloom_size
        self._fp_rate = fp_rate
        self._use_bloom: bool | None = None  # determined on first call

    async def _detect_bloom(self) -> bool:
        """Check if RedisBloom module is available."""
        try:
            await self._redis.execute_command("BF.EXISTS", BLOOM_KEY, "__probe__")
            return True
        except aioredis.ResponseError as e:
            if "unknown command" in str(e).lower() or "ERR" in str(e):
                logger.info("RedisBloom not available, using SET fallback")
                return False
            # BF.EXISTS on non-existent key returns 0, which is fine
            return True
        except Exception:
            logger.info("RedisBloom not available, using SET fallback")
            return False

    async def _ensure_bloom(self) -> None:
        """Create the Bloom filter if it doesn't exist."""
        if self._use_bloom is None:
            self._use_bloom = await self._detect_bloom()

        if self._use_bloom:
            try:
                await self._redis.execute_command(
                    "BF.RESERVE", BLOOM_KEY, self._fp_rate, self._bloom_size, "NONSCALING"
                )
            except aioredis.ResponseError:
                # Already exists — fine
                pass

    async def is_duplicate(self, match_id: str) -> bool:
        """Check if a match has already been seen."""
        await self._ensure_bloom()

        if self._use_bloom:
            result = await self._redis.execute_command("BF.EXISTS", BLOOM_KEY, match_id)
            is_dup = bool(result)
        else:
            is_dup = await self._redis.sismember(SET_KEY, match_id)

        if is_dup:
            metrics.increment("matches_deduplicated")

        return is_dup

    async def mark_seen(self, match_id: str) -> None:
        """Mark a match as seen."""
        await self._ensure_bloom()

        if self._use_bloom:
            await self._redis.execute_command("BF.ADD", BLOOM_KEY, match_id)
        else:
            await self._redis.sadd(SET_KEY, match_id)
