export interface Player {
  playerTag: string;
  name?: string;
  clubTag?: string;
  trophies?: number;
  highestTrophies?: number;
  expLevel?: number;
  rankTier?: string;
  lastSeen?: string;
  pollTier: 1 | 2 | 3 | 4;
  nextPollAt?: string;
  totalMatchesTracked: number;
  createdAt: string;
  updatedAt: string;
}

export interface PlayerBrawlerStats {
  playerTag: string;
  brawlerId: number;
  trophies?: number;
  highestTrophies?: number;
  rank?: number;
  powerLevel?: number;
  starPowers: number[];
  gadgets: number[];
  gears: number[];
  matchesPlayed: number;
  wins: number;
  winRate?: number;
  avgBrawlerTrophies?: number;
  modeStats?: Record<string, { wins: number; total: number }>;
  updatedAt: string;
}

export interface PlayerProfile {
  player: Player;
  brawlerStats: PlayerBrawlerStats[];
  recentMatches: number;
  overallWinRate: number;
  topBrawlers: Array<{
    brawlerId: number;
    brawlerName: string;
    winRate: number;
    matchesPlayed: number;
  }>;
}
