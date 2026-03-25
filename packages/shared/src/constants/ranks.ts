export const RANK_TIERS = {
  bronze1: { name: "Bronze I", order: 1, minTrophies: 0 },
  bronze2: { name: "Bronze II", order: 2, minTrophies: 0 },
  bronze3: { name: "Bronze III", order: 3, minTrophies: 0 },
  silver1: { name: "Silver I", order: 4, minTrophies: 0 },
  silver2: { name: "Silver II", order: 5, minTrophies: 0 },
  silver3: { name: "Silver III", order: 6, minTrophies: 0 },
  gold1: { name: "Gold I", order: 7, minTrophies: 0 },
  gold2: { name: "Gold II", order: 8, minTrophies: 0 },
  gold3: { name: "Gold III", order: 9, minTrophies: 0 },
  diamond1: { name: "Diamond I", order: 10, minTrophies: 0 },
  diamond2: { name: "Diamond II", order: 11, minTrophies: 0 },
  diamond3: { name: "Diamond III", order: 12, minTrophies: 0 },
  mythic1: { name: "Mythic I", order: 13, minTrophies: 0 },
  mythic2: { name: "Mythic II", order: 14, minTrophies: 0 },
  mythic3: { name: "Mythic III", order: 15, minTrophies: 0 },
  legendary1: { name: "Legendary I", order: 16, minTrophies: 0 },
  legendary2: { name: "Legendary II", order: 17, minTrophies: 0 },
  legendary3: { name: "Legendary III", order: 18, minTrophies: 0 },
  masters: { name: "Masters", order: 19, minTrophies: 0 },
} as const;

export type RankTierKey = keyof typeof RANK_TIERS;

export const RANK_TIER_KEYS = Object.keys(RANK_TIERS) as RankTierKey[];

export function getRankTierOrder(tier: string): number {
  const entry = RANK_TIERS[tier as RankTierKey];
  return entry?.order ?? 0;
}

export function isHighRank(tier: string): boolean {
  const order = getRankTierOrder(tier);
  return order >= RANK_TIERS.legendary1.order;
}

export const POLL_TIER_LABELS: Record<number, string> = {
  1: "Registered User",
  2: "Top Ladder",
  3: "Discovered",
  4: "Leaderboard",
};
