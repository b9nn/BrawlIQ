"""Brawlify API Client.

Fetches supplementary data not available in the official BS API:
- Map database with images
- Game mode metadata
- Extended brawler info
"""

import logging
from dataclasses import dataclass, field
from typing import Any

import aiohttp

logger = logging.getLogger(__name__)

BASE_URL = "https://api.brawlapi.com/v1"


@dataclass
class BrawlifyMap:
    id: int
    name: str
    mode: str
    image_url: str | None = None
    environment: str | None = None
    is_disabled: bool = False


@dataclass
class BrawlifyGameMode:
    name: str
    color: str | None = None
    image_url: str | None = None
    description: str | None = None


@dataclass
class BrawlifyBrawler:
    id: int
    name: str
    rarity: str | None = None
    brawler_class: str | None = None
    image_url: str | None = None
    star_powers: list[dict[str, Any]] = field(default_factory=list)
    gadgets: list[dict[str, Any]] = field(default_factory=list)


class BrawlifyClient:
    """Async Brawlify API client for supplementary game data."""

    def __init__(self, max_retries: int = 2):
        self.max_retries = max_retries
        self._session: aiohttp.ClientSession | None = None

    async def _get_session(self) -> aiohttp.ClientSession:
        if self._session is None or self._session.closed:
            self._session = aiohttp.ClientSession(
                headers={"Accept": "application/json"},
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

    async def _request(self, endpoint: str) -> Any:
        session = await self._get_session()
        url = f"{BASE_URL}{endpoint}"

        for attempt in range(self.max_retries + 1):
            try:
                async with session.get(url) as resp:
                    if resp.status == 200:
                        return await resp.json()
                    logger.warning("Brawlify API error %d for %s", resp.status, endpoint)
                    if attempt == self.max_retries:
                        return None
            except aiohttp.ClientError as e:
                logger.warning("Brawlify connection error: %s", e)
                if attempt == self.max_retries:
                    return None
        return None

    async def get_maps(self) -> list[BrawlifyMap]:
        data = await self._request("/maps")
        if not data or "list" not in data:
            return []
        return [
            BrawlifyMap(
                id=item.get("id", 0),
                name=item.get("name", ""),
                mode=item.get("gameMode", {}).get("name", ""),
                image_url=item.get("imageUrl"),
                environment=item.get("environment", {}).get("name"),
                is_disabled=item.get("disabled", False),
            )
            for item in data["list"]
        ]

    async def get_game_modes(self) -> list[BrawlifyGameMode]:
        data = await self._request("/gamemodes")
        if not data or "list" not in data:
            return []
        return [
            BrawlifyGameMode(
                name=item.get("name", ""),
                color=item.get("color"),
                image_url=item.get("imageUrl"),
                description=item.get("description"),
            )
            for item in data["list"]
        ]

    async def get_brawlers(self) -> list[BrawlifyBrawler]:
        data = await self._request("/brawlers")
        if not data or "list" not in data:
            return []
        return [
            BrawlifyBrawler(
                id=item.get("id", 0),
                name=item.get("name", ""),
                rarity=item.get("rarity", {}).get("name"),
                brawler_class=item.get("class", {}).get("name"),
                image_url=item.get("imageUrl"),
                star_powers=item.get("starPowers", []),
                gadgets=item.get("gadgets", []),
            )
            for item in data["list"]
        ]

    async def get_events(self) -> list[dict[str, Any]]:
        data = await self._request("/events")
        if not data or "active" not in data:
            return []
        return data["active"]
