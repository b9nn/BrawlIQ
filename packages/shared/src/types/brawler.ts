export interface Brawler {
  brawlerId: number;
  name: string;
  rarity?: string;
  brawlerClass?: string;
  imageUrl?: string;
  currentStats?: BrawlerStats;
  statsVersion?: string;
}

export interface BrawlerStats {
  hp: number;
  damage: number;
  range: number;
  reloadSpeed: number;
  projectileSpeed?: number;
  speed: string;
}

export interface StarPower {
  starPowerId: number;
  brawlerId: number;
  name: string;
  description?: string;
  stats?: Record<string, unknown>;
}

export interface Gadget {
  gadgetId: number;
  brawlerId: number;
  name: string;
  description?: string;
  stats?: Record<string, unknown>;
}

export interface Gear {
  gearId: number;
  name: string;
  description?: string;
  levelStats?: Record<number, Record<string, unknown>>;
}

export interface LoadoutCombo {
  starPowerId: number;
  gadgetId: number;
  gear1Id: number;
  gear2Id: number;
  winRate: number;
  winRateDelta: number;
}
