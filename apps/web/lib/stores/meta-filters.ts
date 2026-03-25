import { create } from "zustand";

interface MetaFiltersState {
  mode: string | null;
  rankTier: string | null;
  timeWindow: "24h" | "7d";
  setMode: (mode: string | null) => void;
  setRankTier: (tier: string | null) => void;
  setTimeWindow: (tw: "24h" | "7d") => void;
  resetFilters: () => void;
}

export const useMetaFiltersStore = create<MetaFiltersState>((set) => ({
  mode: null,
  rankTier: null,
  timeWindow: "24h",
  setMode: (mode) => set({ mode }),
  setRankTier: (rankTier) => set({ rankTier }),
  setTimeWindow: (timeWindow) => set({ timeWindow }),
  resetFilters: () => set({ mode: null, rankTier: null, timeWindow: "24h" }),
}));
