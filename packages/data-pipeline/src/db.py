"""Database helper using asyncpg for the data pipeline.

Raw SQL instead of ORM — Prisma is for the Node.js API server.
This module handles all PostgreSQL operations for the Python pipeline.
"""

from datetime import datetime
from typing import Any

import asyncpg

from .monitoring import get_logger

logger = get_logger(__name__)


class Database:
    """asyncpg connection pool wrapper with pipeline-specific helpers."""

    def __init__(self, dsn: str, min_size: int = 2, max_size: int = 10):
        self._dsn = dsn
        self._min_size = min_size
        self._max_size = max_size
        self._pool: asyncpg.Pool | None = None

    async def connect(self) -> None:
        """Create the connection pool."""
        self._pool = await asyncpg.create_pool(
            self._dsn,
            min_size=self._min_size,
            max_size=self._max_size,
        )
        logger.info("Database pool created", min_size=self._min_size, max_size=self._max_size)

    async def close(self) -> None:
        """Close the connection pool."""
        if self._pool:
            await self._pool.close()
            logger.info("Database pool closed")

    async def __aenter__(self) -> "Database":
        await self.connect()
        return self

    async def __aexit__(self, *args: Any) -> None:
        await self.close()

    @property
    def pool(self) -> asyncpg.Pool:
        if self._pool is None:
            raise RuntimeError("Database not connected. Call connect() first.")
        return self._pool

    # ── Player operations ──

    async def upsert_player(
        self,
        player_tag: str,
        name: str | None = None,
        trophies: int | None = None,
        highest_trophies: int | None = None,
        club_tag: str | None = None,
        exp_level: int | None = None,
        poll_tier: int = 4,
    ) -> None:
        """Insert or update a player record."""
        await self.pool.execute(
            """
            INSERT INTO players (player_tag, name, trophies, highest_trophies, club_tag, exp_level, poll_tier, updated_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
            ON CONFLICT (player_tag) DO UPDATE SET
                name = COALESCE(EXCLUDED.name, players.name),
                trophies = COALESCE(EXCLUDED.trophies, players.trophies),
                highest_trophies = COALESCE(EXCLUDED.highest_trophies, players.highest_trophies),
                club_tag = COALESCE(EXCLUDED.club_tag, players.club_tag),
                exp_level = COALESCE(EXCLUDED.exp_level, players.exp_level),
                updated_at = NOW()
            """,
            player_tag, name, trophies, highest_trophies, club_tag, exp_level, poll_tier,
        )

    async def update_player_last_seen(self, player_tag: str) -> None:
        """Update a player's last_seen timestamp."""
        await self.pool.execute(
            "UPDATE players SET last_seen = NOW(), updated_at = NOW() WHERE player_tag = $1",
            player_tag,
        )

    async def get_player(self, player_tag: str) -> dict[str, Any] | None:
        """Get a player by tag."""
        row = await self.pool.fetchrow("SELECT * FROM players WHERE player_tag = $1", player_tag)
        return dict(row) if row else None

    async def increment_player_matches(self, player_tag: str, count: int = 1) -> None:
        """Increment a player's total_matches_tracked counter."""
        await self.pool.execute(
            "UPDATE players SET total_matches_tracked = total_matches_tracked + $2, updated_at = NOW() WHERE player_tag = $1",
            player_tag, count,
        )

    # ── Match operations ──

    async def insert_match(self, match: dict[str, Any], players: list[dict[str, Any]]) -> bool:
        """Insert a match and its players in a single transaction.

        Returns True if inserted, False if duplicate (match_id already exists).
        """
        async with self.pool.acquire() as conn:
            async with conn.transaction():
                # Check for existing match
                exists = await conn.fetchval(
                    "SELECT 1 FROM matches WHERE match_id = $1", match["match_id"]
                )
                if exists:
                    return False

                await conn.execute(
                    """
                    INSERT INTO matches (
                        match_id, battle_time, mode, map_name, map_id,
                        duration_seconds, match_type, trophy_range_min, trophy_range_max,
                        rank_tier, season_id, team_a_brawlers, team_b_brawlers, team_a_won
                    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
                    """,
                    match["match_id"],
                    match["battle_time"],
                    match["mode"],
                    match["map_name"],
                    match.get("map_id"),
                    match.get("duration_seconds"),
                    match.get("match_type", "ranked"),
                    match.get("trophy_range_min"),
                    match.get("trophy_range_max"),
                    match.get("rank_tier"),
                    match.get("season_id"),
                    match.get("team_a_brawlers", []),
                    match.get("team_b_brawlers", []),
                    match.get("team_a_won", False),
                )

                # Bulk insert match players
                if players:
                    await conn.executemany(
                        """
                        INSERT INTO match_players (
                            match_id, player_tag, brawler_id, brawler_name, brawler_power,
                            brawler_trophies, star_power_id, gadget_id, gear_1_id, gear_2_id,
                            team, is_star_player
                        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
                        ON CONFLICT DO NOTHING
                        """,
                        [
                            (
                                match["match_id"],
                                p["player_tag"],
                                p["brawler_id"],
                                p["brawler_name"],
                                p.get("brawler_power"),
                                p.get("brawler_trophies"),
                                p.get("star_power_id"),
                                p.get("gadget_id"),
                                p.get("gear_1_id"),
                                p.get("gear_2_id"),
                                p["team"],
                                p.get("is_star_player", False),
                            )
                            for p in players
                        ],
                    )

        return True

    async def insert_matches_bulk(
        self, matches: list[tuple[dict[str, Any], list[dict[str, Any]]]]
    ) -> int:
        """Insert multiple matches in a single transaction. Returns count of inserted."""
        inserted = 0
        async with self.pool.acquire() as conn:
            async with conn.transaction():
                for match, players in matches:
                    exists = await conn.fetchval(
                        "SELECT 1 FROM matches WHERE match_id = $1", match["match_id"]
                    )
                    if exists:
                        continue

                    await conn.execute(
                        """
                        INSERT INTO matches (
                            match_id, battle_time, mode, map_name, map_id,
                            duration_seconds, match_type, trophy_range_min, trophy_range_max,
                            rank_tier, season_id, team_a_brawlers, team_b_brawlers, team_a_won
                        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
                        """,
                        match["match_id"], match["battle_time"], match["mode"],
                        match["map_name"], match.get("map_id"), match.get("duration_seconds"),
                        match.get("match_type", "ranked"), match.get("trophy_range_min"),
                        match.get("trophy_range_max"), match.get("rank_tier"),
                        match.get("season_id"), match.get("team_a_brawlers", []),
                        match.get("team_b_brawlers", []), match.get("team_a_won", False),
                    )

                    if players:
                        await conn.executemany(
                            """
                            INSERT INTO match_players (
                                match_id, player_tag, brawler_id, brawler_name, brawler_power,
                                brawler_trophies, star_power_id, gadget_id, gear_1_id, gear_2_id,
                                team, is_star_player
                            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
                            ON CONFLICT DO NOTHING
                            """,
                            [
                                (
                                    match["match_id"], p["player_tag"], p["brawler_id"],
                                    p["brawler_name"], p.get("brawler_power"),
                                    p.get("brawler_trophies"), p.get("star_power_id"),
                                    p.get("gadget_id"), p.get("gear_1_id"), p.get("gear_2_id"),
                                    p["team"], p.get("is_star_player", False),
                                )
                                for p in players
                            ],
                        )
                    inserted += 1

        return inserted

    # ── Brawler / Map metadata operations ──

    async def upsert_brawler(
        self,
        brawler_id: int,
        name: str,
        rarity: str | None = None,
        brawler_class: str | None = None,
        image_url: str | None = None,
    ) -> None:
        """Insert or update a brawler."""
        await self.pool.execute(
            """
            INSERT INTO brawlers (brawler_id, name, rarity, class, image_url, updated_at)
            VALUES ($1, $2, $3, $4, $5, NOW())
            ON CONFLICT (brawler_id) DO UPDATE SET
                name = EXCLUDED.name,
                rarity = COALESCE(EXCLUDED.rarity, brawlers.rarity),
                class = COALESCE(EXCLUDED.class, brawlers.class),
                image_url = COALESCE(EXCLUDED.image_url, brawlers.image_url),
                updated_at = NOW()
            """,
            brawler_id, name, rarity, brawler_class, image_url,
        )

    async def upsert_star_power(
        self, star_power_id: int, brawler_id: int, name: str, description: str | None = None
    ) -> None:
        """Insert or update a star power."""
        await self.pool.execute(
            """
            INSERT INTO star_powers (star_power_id, brawler_id, name, description)
            VALUES ($1, $2, $3, $4)
            ON CONFLICT (star_power_id) DO UPDATE SET
                name = EXCLUDED.name,
                description = COALESCE(EXCLUDED.description, star_powers.description)
            """,
            star_power_id, brawler_id, name, description,
        )

    async def upsert_gadget(
        self, gadget_id: int, brawler_id: int, name: str, description: str | None = None
    ) -> None:
        """Insert or update a gadget."""
        await self.pool.execute(
            """
            INSERT INTO gadgets (gadget_id, brawler_id, name, description)
            VALUES ($1, $2, $3, $4)
            ON CONFLICT (gadget_id) DO UPDATE SET
                name = EXCLUDED.name,
                description = COALESCE(EXCLUDED.description, gadgets.description)
            """,
            gadget_id, brawler_id, name, description,
        )

    async def upsert_map(
        self,
        name: str,
        mode: str,
        image_url: str | None = None,
        environment: str | None = None,
        is_active: bool = True,
    ) -> int:
        """Insert or update a map. Returns the map_id."""
        row = await self.pool.fetchrow(
            """
            INSERT INTO maps (name, mode, image_url, environment, is_active)
            VALUES ($1, $2, $3, $4, $5)
            ON CONFLICT (name, mode) DO UPDATE SET
                image_url = COALESCE(EXCLUDED.image_url, maps.image_url),
                environment = COALESCE(EXCLUDED.environment, maps.environment),
                is_active = EXCLUDED.is_active
            RETURNING map_id
            """,
            name, mode, image_url, environment, is_active,
        )
        return row["map_id"]

    async def upsert_event_rotation(
        self,
        mode: str,
        map_id: int,
        start_time: datetime,
        end_time: datetime,
        slot_name: str | None = None,
        is_ranked: bool = False,
    ) -> None:
        """Insert an event rotation entry (no update on conflict — rotations are append-only)."""
        await self.pool.execute(
            """
            INSERT INTO event_rotation (slot_name, mode, map_id, start_time, end_time, is_ranked)
            VALUES ($1, $2, $3, $4, $5, $6)
            ON CONFLICT DO NOTHING
            """,
            slot_name, mode, map_id, start_time, end_time, is_ranked,
        )

    async def get_map_id(self, name: str, mode: str) -> int | None:
        """Look up a map_id by name and mode."""
        return await self.pool.fetchval(
            "SELECT map_id FROM maps WHERE name = $1 AND mode = $2", name, mode
        )

    # ── Meta aggregation operations ──

    async def get_brawler_stats(self, interval: str, min_matches: int = 50) -> list[asyncpg.Record]:
        """Aggregate brawler win/pick rates within a time window.

        Args:
            interval: PostgreSQL interval string, e.g. '24 hours', '7 days'
            min_matches: Minimum matches for a brawler to be included
        """
        return await self.pool.fetch(
            """
            SELECT mp.brawler_id, mp.brawler_name, m.mode, m.map_name, m.rank_tier,
                   COUNT(DISTINCT m.match_id) AS matches,
                   SUM(CASE
                       WHEN (mp.team = 'A' AND m.team_a_won) OR (mp.team = 'B' AND NOT m.team_a_won)
                       THEN 1 ELSE 0
                   END) AS wins,
                   AVG(mp.brawler_trophies)::float AS avg_trophies
            FROM match_players mp
            JOIN matches m ON mp.match_id = m.match_id
            WHERE m.battle_time >= NOW() - $1::interval
            GROUP BY mp.brawler_id, mp.brawler_name, m.mode, m.map_name, m.rank_tier
            HAVING COUNT(DISTINCT m.match_id) >= $2
            """,
            interval, min_matches,
        )

    async def get_total_matches(self, interval: str) -> list[asyncpg.Record]:
        """Total matches per mode/map/rankTier (for pick rate denominator)."""
        return await self.pool.fetch(
            """
            SELECT mode, map_name, rank_tier, COUNT(*) AS total_matches
            FROM matches
            WHERE battle_time >= NOW() - $1::interval
            GROUP BY mode, map_name, rank_tier
            """,
            interval,
        )

    async def get_synergy_stats(self, interval: str, min_matches: int = 30) -> list[asyncpg.Record]:
        """Pairwise teammate win rates (same team)."""
        return await self.pool.fetch(
            """
            SELECT mp1.brawler_id AS brawler_a, mp2.brawler_id AS brawler_b,
                   COUNT(*) AS pair_matches,
                   SUM(CASE
                       WHEN (mp1.team = 'A' AND m.team_a_won) OR (mp1.team = 'B' AND NOT m.team_a_won)
                       THEN 1 ELSE 0
                   END) AS pair_wins
            FROM match_players mp1
            JOIN match_players mp2
                ON mp1.match_id = mp2.match_id
                AND mp1.team = mp2.team
                AND mp1.brawler_id < mp2.brawler_id
            JOIN matches m ON mp1.match_id = m.match_id
            WHERE m.battle_time >= NOW() - $1::interval
            GROUP BY mp1.brawler_id, mp2.brawler_id
            HAVING COUNT(*) >= $2
            """,
            interval, min_matches,
        )

    async def get_counter_stats(self, interval: str, min_matches: int = 30) -> list[asyncpg.Record]:
        """Pairwise opponent win rates (different teams)."""
        return await self.pool.fetch(
            """
            SELECT mp1.brawler_id AS brawler_a, mp2.brawler_id AS brawler_b,
                   COUNT(*) AS matchup_matches,
                   SUM(CASE
                       WHEN (mp1.team = 'A' AND m.team_a_won) OR (mp1.team = 'B' AND NOT m.team_a_won)
                       THEN 1 ELSE 0
                   END) AS a_wins
            FROM match_players mp1
            JOIN match_players mp2
                ON mp1.match_id = mp2.match_id
                AND mp1.team != mp2.team
            JOIN matches m ON mp1.match_id = m.match_id
            WHERE m.battle_time >= NOW() - $1::interval
            GROUP BY mp1.brawler_id, mp2.brawler_id
            HAVING COUNT(*) >= $2
            """,
            interval, min_matches,
        )

    async def insert_meta_snapshot(
        self,
        snapshot_time: datetime,
        time_window: str,
        brawler_stats: dict[str, Any],
        mode: str | None = None,
        map_name: str | None = None,
        rank_tier: str | None = None,
        season_id: int | None = None,
    ) -> int:
        """Insert a meta snapshot. Returns the snapshot_id."""
        import json
        return await self.pool.fetchval(
            """
            INSERT INTO meta_snapshots (snapshot_time, time_window, mode, map_name, rank_tier, season_id, brawler_stats)
            VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)
            RETURNING snapshot_id
            """,
            snapshot_time, time_window, mode, map_name, rank_tier, season_id,
            json.dumps(brawler_stats),
        )

    async def get_latest_snapshot(
        self,
        time_window: str,
        mode: str | None = None,
        map_name: str | None = None,
        rank_tier: str | None = None,
    ) -> dict[str, Any] | None:
        """Get the most recent snapshot matching the filters."""
        row = await self.pool.fetchrow(
            """
            SELECT * FROM meta_snapshots
            WHERE time_window = $1
              AND (mode IS NOT DISTINCT FROM $2)
              AND (map_name IS NOT DISTINCT FROM $3)
              AND (rank_tier IS NOT DISTINCT FROM $4)
            ORDER BY snapshot_time DESC
            LIMIT 1
            """,
            time_window, mode, map_name, rank_tier,
        )
        if row is None:
            return None
        result = dict(row)
        # Parse JSONB if it's a string
        if isinstance(result.get("brawler_stats"), str):
            import json
            result["brawler_stats"] = json.loads(result["brawler_stats"])
        return result

    async def get_previous_snapshot(
        self,
        time_window: str,
        before: datetime,
        mode: str | None = None,
    ) -> dict[str, Any] | None:
        """Get the snapshot immediately before the given time."""
        row = await self.pool.fetchrow(
            """
            SELECT * FROM meta_snapshots
            WHERE time_window = $1
              AND snapshot_time < $2
              AND (mode IS NOT DISTINCT FROM $3)
              AND map_name IS NULL
              AND rank_tier IS NULL
            ORDER BY snapshot_time DESC
            LIMIT 1
            """,
            time_window, before, mode,
        )
        if row is None:
            return None
        result = dict(row)
        if isinstance(result.get("brawler_stats"), str):
            import json
            result["brawler_stats"] = json.loads(result["brawler_stats"])
        return result

    async def insert_meta_alert(
        self,
        alert_type: str,
        description: str,
        brawler_id: int | None = None,
        mode: str | None = None,
        magnitude: float | None = None,
    ) -> int:
        """Insert a meta alert. Returns the alert_id."""
        return await self.pool.fetchval(
            """
            INSERT INTO meta_alerts (alert_type, description, brawler_id, mode, magnitude)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING alert_id
            """,
            alert_type, description, brawler_id, mode, magnitude,
        )

    async def get_recent_alerts(self, limit: int = 20) -> list[dict[str, Any]]:
        """Get most recent meta alerts."""
        rows = await self.pool.fetch(
            """
            SELECT * FROM meta_alerts
            ORDER BY created_at DESC
            LIMIT $1
            """,
            limit,
        )
        return [dict(r) for r in rows]
