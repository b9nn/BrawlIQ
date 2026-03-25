"""Meta Aggregation Engine.

Hourly computation job that analyzes match data to produce:
- Win rate, pick rate per brawler x mode x map x rank tier
- Pairwise synergy rates (teammates) and counter rates (opponents)
- Meta shift detection with threshold-based alerting
- Tier list assignment (S/A/B/C/D/F)

Writes results to meta_snapshots and meta_alerts tables.
"""

import asyncio
import json
from collections import defaultdict
from datetime import datetime, timezone

import redis.asyncio as aioredis

from .config import PipelineSettings
from .db import Database
from .monitoring import Timer, get_logger, metrics

logger = get_logger(__name__)

# Time windows to compute snapshots for
TIME_WINDOWS = [
    ("24h", "24 hours"),
    ("48h", "48 hours"),
    ("7d", "7 days"),
]

# Tier thresholds based on win rate
TIER_THRESHOLDS = [
    (0.55, "S"),
    (0.52, "A"),
    (0.49, "B"),
    (0.46, "C"),
    (0.43, "D"),
]
DEFAULT_TIER = "F"

# Trend threshold
TREND_THRESHOLD = 0.01


def _assign_tier(win_rate: float) -> str:
    """Assign a meta tier based on win rate."""
    for threshold, tier in TIER_THRESHOLDS:
        if win_rate >= threshold:
            return tier
    return DEFAULT_TIER


def _compute_trend(current_wr: float, previous_wr: float | None) -> str:
    """Compute trend direction based on win rate change."""
    if previous_wr is None:
        return "stable"
    delta = current_wr - previous_wr
    if delta > TREND_THRESHOLD:
        return "rising"
    elif delta < -TREND_THRESHOLD:
        return "falling"
    return "stable"


def _build_pairwise_map(
    rows: list, key_a: str = "brawler_a", key_b: str = "brawler_b",
    matches_key: str = "pair_matches", wins_key: str = "pair_wins",
) -> dict[int, dict[str, float]]:
    """Build a nested dict of brawler_id -> {partner_id: win_rate} from query rows."""
    result: dict[int, dict[str, float]] = defaultdict(dict)
    for row in rows:
        a = row[key_a]
        b = row[key_b]
        total = row[matches_key]
        wins = row[wins_key]
        rate = wins / total if total > 0 else 0.5

        result[a][str(b)] = round(rate, 4)
        # For synergies, the rate is symmetric
        # For counters, we need the inverse for brawler B
        if wins_key == "pair_wins":
            # Synergy: same rate for both
            result[b][str(a)] = round(rate, 4)
        else:
            # Counter: inverse for B
            result[b][str(a)] = round(1.0 - rate, 4)

    # Keep only top 10 per brawler (sorted by rate descending)
    trimmed: dict[int, dict[str, float]] = {}
    for brawler_id, partners in result.items():
        sorted_partners = sorted(partners.items(), key=lambda x: x[1], reverse=True)[:10]
        trimmed[brawler_id] = dict(sorted_partners)
    return trimmed


class MetaAggregator:
    """Hourly meta snapshot computation engine."""

    def __init__(self, db: Database, redis: aioredis.Redis, settings: PipelineSettings):
        self.db = db
        self._redis = redis
        self.settings = settings
        self._stop_event = asyncio.Event()

    def stop(self) -> None:
        """Signal the aggregator to stop."""
        self._stop_event.set()

    async def run(self) -> None:
        """Main aggregation loop — runs hourly."""
        logger.info("Meta aggregator started", interval_seconds=self.settings.meta_aggregation_interval)

        # Initial computation on startup
        await self.compute_snapshot()

        while not self._stop_event.is_set():
            try:
                await asyncio.wait_for(
                    self._stop_event.wait(),
                    timeout=self.settings.meta_aggregation_interval,
                )
                break  # stop_event was set
            except asyncio.TimeoutError:
                pass  # interval elapsed

            await self.compute_snapshot()

        logger.info("Meta aggregator stopped")

    async def compute_snapshot(self) -> None:
        """Run one full meta computation cycle."""
        now = datetime.now(timezone.utc)
        logger.info("Starting meta computation")

        with Timer(metrics, "meta_computation"):
            snapshots_created = 0
            alerts_generated = 0

            for window_label, interval_str in TIME_WINDOWS:
                # Only compute synergies/counters for 24h (expensive queries)
                compute_pairwise = window_label == "24h"

                count = await self._compute_window(
                    now, window_label, interval_str, compute_pairwise
                )
                snapshots_created += count

            # Shift detection on the 24h global snapshot
            alerts_generated = await self._detect_shifts(now)

            metrics.increment("meta_snapshots_computed", snapshots_created)
            metrics.increment("meta_alerts_generated", alerts_generated)

            logger.info(
                "Meta computation complete",
                snapshots=snapshots_created,
                alerts=alerts_generated,
            )

    async def _compute_window(
        self,
        now: datetime,
        window_label: str,
        interval_str: str,
        compute_pairwise: bool,
    ) -> int:
        """Compute snapshots for a single time window. Returns count of snapshots created."""
        # Get aggregate brawler stats
        brawler_rows = await self.db.get_brawler_stats(
            interval_str, self.settings.meta_min_matches
        )
        total_rows = await self.db.get_total_matches(interval_str)

        if not brawler_rows:
            logger.info("No match data for window", window=window_label)
            return 0

        # Build total matches lookup: (mode, map_name, rank_tier) -> total
        totals: dict[tuple, int] = {}
        for row in total_rows:
            key = (row["mode"], row["map_name"], row["rank_tier"])
            totals[key] = row["total_matches"]

        # Get pairwise data (24h only)
        synergy_map: dict[int, dict[str, float]] = {}
        counter_map: dict[int, dict[str, float]] = {}
        if compute_pairwise:
            synergy_rows = await self.db.get_synergy_stats(
                interval_str, self.settings.meta_synergy_min_matches
            )
            counter_rows = await self.db.get_counter_stats(
                interval_str, self.settings.meta_synergy_min_matches
            )
            synergy_map = _build_pairwise_map(
                synergy_rows, matches_key="pair_matches", wins_key="pair_wins"
            )
            counter_map = _build_pairwise_map(
                counter_rows, key_a="brawler_a", key_b="brawler_b",
                matches_key="matchup_matches", wins_key="a_wins",
            )

        # Group stats by (mode, map_name, rank_tier) for per-mode snapshots
        # Also build global stats
        global_stats: dict[int, dict] = {}
        mode_stats: dict[str, dict[int, dict]] = defaultdict(dict)
        brawler_names: dict[int, str] = {}

        for row in brawler_rows:
            brawler_id = row["brawler_id"]
            brawler_name = row["brawler_name"]
            mode = row["mode"]
            matches = row["matches"]
            wins = row["wins"]
            avg_trophies = row["avg_trophies"]

            brawler_names[brawler_id] = brawler_name

            total_key = (mode, row["map_name"], row["rank_tier"])
            total_matches = totals.get(total_key, 1)
            # Pick rate: how often this brawler appears relative to total player slots
            # Each match has 6 players, so denominator is total_matches * 6
            pick_rate = matches / (total_matches * 6) if total_matches > 0 else 0

            win_rate = wins / matches if matches > 0 else 0.5

            entry = {
                "winRate": round(win_rate, 4),
                "pickRate": round(pick_rate, 4),
                "matches": matches,
                "avgTrophies": round(avg_trophies, 1) if avg_trophies else None,
                "synergies": synergy_map.get(brawler_id, {}),
                "counters": counter_map.get(brawler_id, {}),
            }

            # Accumulate into global stats
            if brawler_id in global_stats:
                g = global_stats[brawler_id]
                total_m = g["matches"] + matches
                g["winRate"] = round(
                    (g["winRate"] * g["matches"] + win_rate * matches) / total_m, 4
                )
                g["pickRate"] = round(
                    (g["pickRate"] * g["matches"] + pick_rate * matches) / total_m, 4
                )
                g["matches"] = total_m
                if avg_trophies and g["avgTrophies"]:
                    g["avgTrophies"] = round(
                        (g["avgTrophies"] * (total_m - matches) + avg_trophies * matches) / total_m, 1
                    )
            else:
                global_stats[brawler_id] = dict(entry)

            # Per-mode stats
            if mode:
                if brawler_id in mode_stats[mode]:
                    ms = mode_stats[mode][brawler_id]
                    total_m = ms["matches"] + matches
                    ms["winRate"] = round(
                        (ms["winRate"] * ms["matches"] + win_rate * matches) / total_m, 4
                    )
                    ms["pickRate"] = round(
                        (ms["pickRate"] * ms["matches"] + pick_rate * matches) / total_m, 4
                    )
                    ms["matches"] = total_m
                else:
                    mode_stats[mode][brawler_id] = dict(entry)

        snapshots = 0

        # Insert global snapshot
        global_json = {str(bid): stats for bid, stats in global_stats.items()}
        await self.db.insert_meta_snapshot(
            snapshot_time=now,
            time_window=window_label,
            brawler_stats=global_json,
        )
        snapshots += 1

        # Insert per-mode snapshots
        for mode, brawler_data in mode_stats.items():
            mode_json = {str(bid): stats for bid, stats in brawler_data.items()}
            await self.db.insert_meta_snapshot(
                snapshot_time=now,
                time_window=window_label,
                brawler_stats=mode_json,
                mode=mode,
            )
            snapshots += 1

        return snapshots

    async def _detect_shifts(self, now: datetime) -> int:
        """Compare current 24h snapshot against previous and generate alerts."""
        current = await self.db.get_latest_snapshot("24h")
        if current is None:
            return 0

        previous = await self.db.get_previous_snapshot("24h", before=now)
        if previous is None:
            logger.info("No previous snapshot for shift detection (first run)")
            return 0

        current_stats = current.get("brawler_stats", {})
        previous_stats = previous.get("brawler_stats", {})

        alerts = 0

        for brawler_id_str, stats in current_stats.items():
            prev = previous_stats.get(brawler_id_str)
            if prev is None:
                continue

            matches = stats.get("matches", 0)
            if matches < self.settings.meta_min_matches:
                continue

            current_wr = stats.get("winRate", 0.5)
            prev_wr = prev.get("winRate", 0.5)
            delta_wr = current_wr - prev_wr

            current_pr = stats.get("pickRate", 0)
            prev_pr = prev.get("pickRate", 0)
            delta_pr = current_pr - prev_pr

            brawler_id = int(brawler_id_str) if brawler_id_str.isdigit() else None

            # Win rate shift alert
            if abs(delta_wr) >= self.settings.meta_win_rate_shift_threshold:
                direction = "increased" if delta_wr > 0 else "decreased"
                description = (
                    f"Brawler {brawler_id_str} win rate {direction} by "
                    f"{abs(delta_wr)*100:.1f}% ({prev_wr*100:.1f}% → {current_wr*100:.1f}%)"
                )
                alert_id = await self.db.insert_meta_alert(
                    alert_type="win_rate_shift",
                    description=description,
                    brawler_id=brawler_id,
                    magnitude=round(delta_wr, 4),
                )
                await self._publish_alert({
                    "alertId": alert_id,
                    "alertType": "win_rate_shift",
                    "brawlerId": brawler_id,
                    "description": description,
                    "magnitude": round(delta_wr, 4),
                })
                alerts += 1

            # Pick rate spike alert
            if abs(delta_pr) >= self.settings.meta_pick_rate_shift_threshold:
                direction = "spiked" if delta_pr > 0 else "dropped"
                description = (
                    f"Brawler {brawler_id_str} pick rate {direction} by "
                    f"{abs(delta_pr)*100:.1f}% ({prev_pr*100:.1f}% → {current_pr*100:.1f}%)"
                )
                alert_id = await self.db.insert_meta_alert(
                    alert_type="pick_rate_spike",
                    description=description,
                    brawler_id=brawler_id,
                    magnitude=round(delta_pr, 4),
                )
                await self._publish_alert({
                    "alertId": alert_id,
                    "alertType": "pick_rate_spike",
                    "brawlerId": brawler_id,
                    "description": description,
                    "magnitude": round(delta_pr, 4),
                })
                alerts += 1

        if alerts > 0:
            logger.info("Meta shifts detected", alerts=alerts)

        return alerts

    async def _publish_alert(self, alert: dict) -> None:
        """Publish an alert to Redis for real-time subscribers."""
        try:
            await self._redis.publish("meta_alerts", json.dumps(alert))
        except Exception as e:
            logger.warning("Failed to publish alert to Redis", error=str(e))
