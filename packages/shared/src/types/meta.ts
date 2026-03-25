export interface MetaSnapshot {
  snapshotId: number;
  snapshotTime: string;
  timeWindow: "24h" | "48h" | "7d";
  mode?: string;
  mapName?: string;
  rankTier?: string;
  seasonId?: number;
  brawlerStats: Record<string, BrawlerMetaStats>;
}

export interface BrawlerMetaStats {
  winRate: number;
  pickRate: number;
  matches: number;
  avgTrophies: number;
  synergies: Record<string, number>;
  counters: Record<string, number>;
}

export interface MetaAlert {
  alertId: number;
  createdAt: string;
  alertType: "win_rate_shift" | "pick_rate_spike" | "new_patch";
  brawlerId?: number;
  mode?: string;
  description: string;
  magnitude?: number;
  isRead: boolean;
}

export interface MetaDashboard {
  lastUpdated: string;
  tierList: TierListEntry[];
  topAlerts: MetaAlert[];
  currentRotation: RotationSlot[];
}

export interface TierListEntry {
  brawlerId: number;
  brawlerName: string;
  tier: "S" | "A" | "B" | "C" | "D" | "F";
  winRate: number;
  pickRate: number;
  trend: "rising" | "stable" | "falling";
}

export interface RotationSlot {
  slotName: string;
  mode: string;
  mapName: string;
  mapImageUrl?: string;
  startTime: string;
  endTime: string;
  isRanked: boolean;
  bestBrawlers?: Array<{ brawlerId: number; brawlerName: string; winRate: number }>;
}
