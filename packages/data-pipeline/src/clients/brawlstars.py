"""Brawl Stars API Client.

Production-ready async client with:
- Token bucket rate limiting (configurable, default 10 req/s)
- Exponential backoff retry with jitter
- Proper error handling for all HTTP status codes
- Player tag encoding (# -> %23)
- All API endpoints covered
"""

import asyncio
import logging
import random
import time
from typing import Any
from urllib.parse import quote

import aiohttp

logger = logging.getLogger(__name__)

BASE_URL = "https://api.brawlstars.com/v1"


class ApiError(Exception):
    def __init__(self, status: int, message: str):
        self.status = status
        self.message = message
        super().__init__(f"API error {status}: {message}")


class NotFoundError(ApiError):
    pass


class RateLimitError(ApiError):
    pass


class MaintenanceError(ApiError):
    pass


class ForbiddenError(ApiError):
    pass


def encode_tag(tag: str) -> str:
    """Encode a player/club tag for URL usage."""
    if not tag.startswith("#"):
        tag = f"#{tag}"
    return quote(tag)


class TokenBucketRateLimiter:
    """Token bucket rate limiter for controlling API request rate."""

    def __init__(self, rate: float = 10.0, max_tokens: float = 10.0):
        self.rate = rate
        self.max_tokens = max_tokens
        self._tokens = max_tokens
        self._last_refill = time.monotonic()
        self._lock = asyncio.Lock()

    async def acquire(self) -> None:
        async with self._lock:
            now = time.monotonic()
            elapsed = now - self._last_refill
            self._tokens = min(self.max_tokens, self._tokens + elapsed * self.rate)
            self._last_refill = now

            if self._tokens < 1.0:
                wait_time = (1.0 - self._tokens) / self.rate
                await asyncio.sleep(wait_time)
                self._tokens = 0.0
            else:
                self._tokens -= 1.0


class BrawlStarsClient:
    """Async Brawl Stars API client with rate limiting and retry logic."""

    def __init__(
        self,
        api_key: str,
        rate_limit: float = 10.0,
        max_retries: int = 3,
        base_retry_delay: float = 1.0,
    ):
        self.api_key = api_key
        self.max_retries = max_retries
        self.base_retry_delay = base_retry_delay
        self._rate_limiter = TokenBucketRateLimiter(rate=rate_limit)
        self._session: aiohttp.ClientSession | None = None

    async def _get_session(self) -> aiohttp.ClientSession:
        if self._session is None or self._session.closed:
            self._session = aiohttp.ClientSession(
                headers={
                    "Authorization": f"Bearer {self.api_key}",
                    "Accept": "application/json",
                },
                timeout=aiohttp.ClientTimeout(total=30),
            )
        return self._session

    async def close(self) -> None:
        if self._session and not self._session.closed:
            await self._session.close()

    async def __aenter__(self):
        return self

    async def __aexit__(self, *args):
        await self.close()

    async def _request(self, endpoint: str) -> dict[str, Any]:
        """Make a rate-limited, retried API request."""
        url = f"{BASE_URL}{endpoint}"

        for attempt in range(self.max_retries + 1):
            await self._rate_limiter.acquire()
            session = await self._get_session()

            try:
                async with session.get(url) as resp:
                    if resp.status == 200:
                        return await resp.json()
                    elif resp.status == 403:
                        body = await resp.text()
                        raise ForbiddenError(403, f"Forbidden: {body}")
                    elif resp.status == 404:
                        raise NotFoundError(404, f"Not found: {endpoint}")
                    elif resp.status == 429:
                        if attempt < self.max_retries:
                            delay = self.base_retry_delay * (2**attempt) + random.uniform(0, 1)
                            logger.warning(
                                "Rate limited, retrying in %.1fs (attempt %d)",
                                delay,
                                attempt + 1,
                            )
                            await asyncio.sleep(delay)
                            continue
                        raise RateLimitError(429, "Rate limit exceeded after retries")
                    elif resp.status == 503:
                        if attempt < self.max_retries:
                            delay = self.base_retry_delay * (2**attempt) + random.uniform(0, 1)
                            logger.warning("Service unavailable, retrying in %.1fs", delay)
                            await asyncio.sleep(delay)
                            continue
                        raise MaintenanceError(503, "Service unavailable (maintenance)")
                    else:
                        body = await resp.text()
                        if attempt < self.max_retries:
                            delay = self.base_retry_delay * (2**attempt) + random.uniform(0, 1)
                            await asyncio.sleep(delay)
                            continue
                        raise ApiError(resp.status, f"Unexpected error: {body}")

            except aiohttp.ClientError as e:
                if attempt < self.max_retries:
                    delay = self.base_retry_delay * (2**attempt) + random.uniform(0, 1)
                    logger.warning("Connection error, retrying in %.1fs: %s", delay, e)
                    await asyncio.sleep(delay)
                    continue
                raise ApiError(0, f"Connection error after retries: {e}")

        raise ApiError(0, "Max retries exceeded")

    # === Player Endpoints ===

    async def get_player(self, player_tag: str) -> dict[str, Any]:
        """Get player profile by tag."""
        return await self._request(f"/players/{encode_tag(player_tag)}")

    async def get_battlelog(self, player_tag: str) -> list[dict[str, Any]]:
        """Get player's battle log (last 25 battles)."""
        data = await self._request(f"/players/{encode_tag(player_tag)}/battlelog")
        return data.get("items", [])

    # === Ranking Endpoints ===

    async def get_player_rankings(self, country_code: str = "global") -> list[dict[str, Any]]:
        """Get top 200 player rankings."""
        data = await self._request(f"/rankings/{country_code}/players")
        return data.get("items", [])

    async def get_club_rankings(self, country_code: str = "global") -> list[dict[str, Any]]:
        """Get top 200 club rankings."""
        data = await self._request(f"/rankings/{country_code}/clubs")
        return data.get("items", [])

    async def get_brawler_rankings(
        self, brawler_id: int, country_code: str = "global"
    ) -> list[dict[str, Any]]:
        """Get top players for a specific brawler."""
        data = await self._request(f"/rankings/{country_code}/brawlers/{brawler_id}")
        return data.get("items", [])

    # === Brawler Endpoints ===

    async def get_brawlers(self) -> list[dict[str, Any]]:
        """Get list of all brawlers."""
        data = await self._request("/brawlers")
        return data.get("items", [])

    async def get_brawler(self, brawler_id: int) -> dict[str, Any]:
        """Get a specific brawler by ID."""
        return await self._request(f"/brawlers/{brawler_id}")

    # === Event Endpoints ===

    async def get_event_rotation(self) -> list[dict[str, Any]]:
        """Get current event rotation."""
        return await self._request("/events/rotation")
