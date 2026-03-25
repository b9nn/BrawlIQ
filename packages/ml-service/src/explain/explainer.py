"""Explainability Engine.

Generates human-readable explanations for draft recommendations by
decomposing factored model scores into interpretable reasons.
"""

from dataclasses import dataclass


@dataclass
class FactoredScores:
    synergy_score: float
    counter_score: float
    map_fit_score: float
    synergy_details: dict[str, float]  # {ally_brawler_name: pairwise_score}
    counter_details: dict[str, float]  # {enemy_brawler_name: pairwise_score}


class ExplainabilityEngine:
    """Generates human-readable explanations from factored model scores."""

    SYNERGY_THRESHOLD = 0.15
    COUNTER_THRESHOLD = 0.15
    MAP_FIT_THRESHOLD = 0.20

    def explain_draft_recommendation(
        self,
        candidate_name: str,
        scores: FactoredScores,
        map_name: str,
        historical_matchup_win_rates: dict[str, float] | None = None,
    ) -> list[str]:
        """Generate ranked list of explanation strings for a draft recommendation.

        Args:
            candidate_name: Name of the recommended brawler.
            scores: Factored scores from the model's sub-modules.
            map_name: Name of the current map.
            historical_matchup_win_rates: Optional dict of {enemy_name: win_rate}
                from historical data for more precise explanations.

        Returns:
            List of reason strings sorted by impact (strongest first).
        """
        reasons: list[tuple[float, str]] = []

        # Counter reasons — who does this brawler counter on the enemy team?
        if scores.counter_details:
            best_counter_name = max(scores.counter_details, key=scores.counter_details.get)
            best_counter_score = scores.counter_details[best_counter_name]

            if best_counter_score > self.COUNTER_THRESHOLD:
                if historical_matchup_win_rates and best_counter_name in historical_matchup_win_rates:
                    wr = historical_matchup_win_rates[best_counter_name]
                    reasons.append((
                        best_counter_score,
                        f"Counters their {best_counter_name} ({wr:.0%} win rate in this matchup)",
                    ))
                else:
                    reasons.append((
                        best_counter_score,
                        f"Strong counter to their {best_counter_name}",
                    ))

        # Synergy reasons — who does this brawler work well with?
        if scores.synergy_details:
            best_synergy_name = max(scores.synergy_details, key=scores.synergy_details.get)
            best_synergy_score = scores.synergy_details[best_synergy_name]

            if best_synergy_score > self.SYNERGY_THRESHOLD:
                reasons.append((
                    best_synergy_score,
                    f"Strong synergy with your {best_synergy_name}",
                ))

        # Map fit reason
        if scores.map_fit_score > self.MAP_FIT_THRESHOLD:
            reasons.append((
                scores.map_fit_score,
                f"Excels on {map_name}",
            ))
        elif scores.map_fit_score < -self.MAP_FIT_THRESHOLD:
            reasons.append((
                abs(scores.map_fit_score),
                f"Note: not ideal for {map_name}, but strong matchup advantages compensate",
            ))

        # Sort by impact score (highest first) and return just the reason strings
        reasons.sort(key=lambda x: x[0], reverse=True)
        return [reason for _, reason in reasons]

    def explain_loadout(
        self,
        recommended_loadout: dict,
        alternative_loadout: dict,
        win_rate_delta: float,
    ) -> str:
        """Generate explanation for why one loadout is recommended over another."""
        parts = []

        if recommended_loadout.get("star_power") != alternative_loadout.get("star_power"):
            parts.append(f"{recommended_loadout['star_power_name']} over {alternative_loadout['star_power_name']}")

        if recommended_loadout.get("gadget") != alternative_loadout.get("gadget"):
            parts.append(f"{recommended_loadout['gadget_name']} over {alternative_loadout['gadget_name']}")

        change_desc = " and ".join(parts) if parts else "This loadout"
        return f"{change_desc} (+{win_rate_delta:.1%} win rate in this context)"
