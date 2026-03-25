export interface DraftRequest {
  mapName: string;
  mode: string;
  rankTier?: string;
  alliedBrawlers: number[];
  enemyBrawlers: number[];
  playerTag?: string;
}

export interface DraftRecommendation {
  brawlerId: number;
  brawlerName: string;
  winProbability: number;
  confidence: number;
  reasons: string[];
  isPersonalized: boolean;
  personalWinRate?: number;
}

export interface DraftResponse {
  recommendations: DraftRecommendation[];
  mapName: string;
  mode: string;
  enemyPrediction?: EnemyPrediction;
}

export interface LoadoutRequest {
  brawlerId: number;
  mapName: string;
  mode: string;
  alliedBrawlers: number[];
  enemyBrawlers: number[];
}

export interface LoadoutResponse {
  brawlerId: number;
  recommendations: Array<{
    starPowerId: number;
    starPowerName: string;
    gadgetId: number;
    gadgetName: string;
    gear1Id: number;
    gear1Name: string;
    gear2Id: number;
    gear2Name: string;
    winRate: number;
    winRateDelta: number;
    reason: string;
  }>;
}

export interface EnemyPrediction {
  predictions: Array<{
    brawlerId: number;
    brawlerName: string;
    probability: number;
  }>;
  confidence: number;
}

export interface MatchAnalysis {
  matchId: string;
  insights: MatchInsight[];
  overallAssessment: string;
}

export interface MatchInsight {
  type: "draft" | "loadout" | "matchup" | "composition" | "personal";
  severity: "major" | "minor" | "info";
  message: string;
  details?: string;
  winRateDelta?: number;
}

export interface ApiError {
  error: string;
  code: string;
}

export interface HealthResponse {
  status: "ok";
  timestamp: string;
  version: string;
}
