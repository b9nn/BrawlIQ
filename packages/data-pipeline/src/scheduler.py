"""Polling Scheduler.

Manages a priority queue of player tags to poll, using Redis sorted sets.
Players are assigned tiers that determine polling frequency.

Redis keys:
  brawliq:poll_queue    — ZSET: {player_tag: next_poll_timestamp}
  brawliq:player_tiers  — HASH: {player_tag: tier}
"""

import time

import redis.asyncio as aioredis

from .monitoring import get_logger, metrics

logger = get_logger(__name__)

QUEUE_KEY = "brawliq:poll_queue"
TIERS_KEY = "brawliq:player_tiers"

# Lua script for atomic dequeue: get players due for polling and re-enqueue
# with their next poll time in a single atomic operation.
DEQUEUE_LUA = """
local queue_key = KEYS[1]
local tiers_key = KEYS[2]
local now = tonumber(ARGV[1])
local batch_size = tonumber(ARGV[2])
local default_interval = tonumber(ARGV[3])

local results = redis.call('ZRANGEBYSCORE', queue_key, '-inf', now, 'LIMIT', 0, batch_size)

for _, tag in ipairs(results) do
    local tier = redis.call('HGET', tiers_key, tag)
    local interval = default_interval
    if tier == '1' then interval = 150
    elseif tier == '2' then interval = 450
    elseif tier == '3' then interval = 2700
    elseif tier == '4' then interval = 10800
    end
    redis.call('ZADD', queue_key, now + interval, tag)
end

return results
"""


class PollScheduler:
    """Manages the polling priority queue."""

    TIER_INTERVALS = {
        1: 150,    # 2.5 minutes — registered users
        2: 450,    # 7.5 minutes — top ladder
        3: 2700,   # 45 minutes — discovered players
        4: 10800,  # 3 hours — leaderboard
    }

    def __init__(self, redis: aioredis.Redis):
        self._redis = redis
        self._dequeue_sha: str | None = None

    async def _ensure_script(self) -> str:
        """Load the dequeue Lua script and cache its SHA."""
        if self._dequeue_sha is None:
            self._dequeue_sha = await self._redis.script_load(DEQUEUE_LUA)
        return self._dequeue_sha

    async def enqueue(self, player_tag: str, tier: int = 4) -> None:
        """Add a player to the polling queue.

        Sets the next poll time to now (immediate first poll) and stores the tier.
        Does not overwrite if the player is already queued (NX flag).
        """
        now = time.time()
        # Only add if not already in queue
        await self._redis.zadd(QUEUE_KEY, {player_tag: now}, nx=True)
        await self._redis.hset(TIERS_KEY, player_tag, str(tier))

    async def dequeue_batch(self, batch_size: int = 10) -> list[str]:
        """Get the next batch of player tags ready to poll.

        Atomically retrieves players whose next_poll_time <= now
        and re-enqueues them with their next scheduled time.
        """
        sha = await self._ensure_script()
        now = time.time()
        default_interval = self.TIER_INTERVALS[4]

        results = await self._redis.evalsha(
            sha, 2, QUEUE_KEY, TIERS_KEY, str(now), str(batch_size), str(default_interval)
        )

        tags = [tag.decode() if isinstance(tag, bytes) else tag for tag in results]
        metrics.gauge("poll_queue_dequeued", len(tags))
        return tags

    async def update_tier(self, player_tag: str, tier: int) -> None:
        """Update a player's polling tier."""
        if tier not in self.TIER_INTERVALS:
            raise ValueError(f"Invalid tier {tier}, must be 1-4")
        await self._redis.hset(TIERS_KEY, player_tag, str(tier))

    async def get_queue_size(self) -> int:
        """Get the total number of players in the polling queue."""
        size = await self._redis.zcard(QUEUE_KEY)
        metrics.gauge("poll_queue_size", size)
        return size

    async def remove(self, player_tag: str) -> None:
        """Remove a player from the polling queue."""
        await self._redis.zrem(QUEUE_KEY, player_tag)
        await self._redis.hdel(TIERS_KEY, player_tag)
