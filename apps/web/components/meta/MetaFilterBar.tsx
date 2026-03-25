"use client";

import { PillNav } from "@/components/ui/PillNav";
import { useMetaFiltersStore } from "@/lib/stores/meta-filters";
import { GAME_MODES, RANKED_MODES } from "@brawliq/shared";

const modeItems = [
  { label: "All Modes", value: "" },
  ...RANKED_MODES.map((key) => ({
    label: GAME_MODES[key],
    value: key,
  })),
];

const rankItems = [
  { label: "All Ranks", value: "" },
  { label: "Bronze", value: "bronze" },
  { label: "Silver", value: "silver" },
  { label: "Gold", value: "gold" },
  { label: "Diamond", value: "diamond" },
  { label: "Mythic", value: "mythic" },
  { label: "Legendary", value: "legendary" },
  { label: "Masters", value: "masters" },
];

const timeItems = [
  { label: "24h", value: "24h" },
  { label: "7d", value: "7d" },
];

export function MetaFilterBar() {
  const { mode, rankTier, timeWindow, setMode, setRankTier, setTimeWindow } =
    useMetaFiltersStore();

  return (
    <div className="flex flex-wrap gap-3 mb-6">
      <PillNav
        items={modeItems}
        value={mode ?? ""}
        onChange={(v) => setMode(v || null)}
      />
      <PillNav
        items={rankItems}
        value={rankTier ?? ""}
        onChange={(v) => setRankTier(v || null)}
      />
      <PillNav
        items={timeItems}
        value={timeWindow}
        onChange={(v) => setTimeWindow(v as "24h" | "7d")}
      />
    </div>
  );
}
