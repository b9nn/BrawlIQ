export interface Match {
  matchId: string;
  battleTime: string;
  mode: string;
  mapName: string;
  mapId?: number;
  durationSeconds?: number;
  matchType: "ranked" | "ladder" | "challenge" | "friendly";
  trophyRangeMin?: number;
  trophyRangeMax?: number;
  rankTier?: string;
  seasonId?: number;
  teamABrawlers: string[];
  teamBBrawlers: string[];
  teamAWon: boolean;
  ingestedAt: string;
}

export interface MatchPlayer {
  matchId: string;
  playerTag: string;
  brawlerId: number;
  brawlerName: string;
  brawlerPower?: number;
  brawlerTrophies?: number;
  starPowerId?: number;
  gadgetId?: number;
  gear1Id?: number;
  gear2Id?: number;
  team: "a" | "b";
  isStarPlayer: boolean;
}

export interface RawBattleLogEntry {
  battleTime: string;
  event: {
    id: number;
    mode: string;
    map: string;
  };
  battle: {
    mode: string;
    type: string;
    result?: string;
    duration?: number;
    starPlayer?: { tag: string; name: string };
    teams?: Array<
      Array<{
        tag: string;
        name: string;
        brawler: {
          id: number;
          name: string;
          power: number;
          trophies: number;
          starPowers?: Array<{ id: number; name: string }>;
          gadgets?: Array<{ id: number; name: string }>;
          gears?: Array<{ id: number; name: string; level: number }>;
        };
      }>
    >;
  };
}
