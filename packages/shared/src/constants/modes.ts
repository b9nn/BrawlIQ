export const GAME_MODES = {
  gemGrab: "Gem Grab",
  brawlBall: "Brawl Ball",
  heist: "Heist",
  bounty: "Bounty",
  siege: "Siege",
  hotZone: "Hot Zone",
  knockout: "Knockout",
  wipeout: "Wipeout",
  payload: "Payload",
  gemGrabRanked: "Gem Grab",
  brawlBallRanked: "Brawl Ball",
} as const;

export type GameModeKey = keyof typeof GAME_MODES;

export const RANKED_MODES: GameModeKey[] = [
  "gemGrab",
  "brawlBall",
  "heist",
  "bounty",
  "hotZone",
  "knockout",
];

export const MATCH_TYPES = {
  ranked: "Ranked",
  ladder: "Ladder",
  challenge: "Challenge",
  friendly: "Friendly",
} as const;

export type MatchType = keyof typeof MATCH_TYPES;

export const MODE_ICON_MAP: Record<string, string> = {
  gemGrab: "gem-grab",
  brawlBall: "brawl-ball",
  heist: "heist",
  bounty: "bounty",
  hotZone: "hot-zone",
  knockout: "knockout",
  wipeout: "wipeout",
  payload: "payload",
};
