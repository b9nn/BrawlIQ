import { useQuery } from "@tanstack/react-query";
import { apiFetch, buildMetaUrl } from "../api";
import type {
  MetaDashboard,
  MetaAlert,
} from "@brawliq/shared";

interface BrawlerDetailResponse {
  brawlerId: number;
  brawlerName: string;
  imageUrl?: string;
  tier: "S" | "A" | "B" | "C" | "D" | "F";
  trend: "rising" | "stable" | "falling";
  overall: {
    winRate: number;
    pickRate: number;
    matches: number;
    avgTrophies: number;
    synergies: Record<string, number>;
    counters: Record<string, number>;
  };
  modeBreakdown: Record<
    string,
    {
      winRate: number;
      pickRate: number;
      matches: number;
      avgTrophies: number;
      synergies: Record<string, number>;
      counters: Record<string, number>;
    }
  >;
  lastUpdated: string;
}

interface MapDetailResponse {
  mapId: number;
  mapName: string;
  mode: string;
  imageUrl?: string;
  environment?: string;
  topBrawlers: Array<{
    brawlerId: number;
    brawlerName: string;
    winRate: number;
    pickRate: number;
    matches: number;
  }>;
  lastUpdated: string;
}

interface AlertsResponse {
  alerts: MetaAlert[];
  total: number;
  limit: number;
  offset: number;
}

interface MetaFilters {
  mode?: string | null;
  rankTier?: string | null;
  timeWindow?: string;
}

export function useMetaDashboard(
  filters?: MetaFilters,
  initialData?: MetaDashboard
) {
  return useQuery<MetaDashboard>({
    queryKey: ["meta", "dashboard", filters],
    queryFn: () =>
      apiFetch<MetaDashboard>(
        buildMetaUrl("dashboard", {
          mode: filters?.mode,
          rankTier: filters?.rankTier,
          timeWindow: filters?.timeWindow,
        })
      ),
    initialData,
    staleTime: 60_000,
  });
}

export function useBrawlerDetail(id: number) {
  return useQuery<BrawlerDetailResponse>({
    queryKey: ["meta", "brawler", id],
    queryFn: () =>
      apiFetch<BrawlerDetailResponse>(`/api/v1/meta/brawler/${id}`),
    staleTime: 120_000,
    enabled: id > 0,
  });
}

export function useMapDetail(id: number) {
  return useQuery<MapDetailResponse>({
    queryKey: ["meta", "map", id],
    queryFn: () => apiFetch<MapDetailResponse>(`/api/v1/meta/map/${id}`),
    staleTime: 120_000,
    enabled: id > 0,
  });
}

export function useMetaAlerts(params?: {
  limit?: number;
  offset?: number;
  unreadOnly?: boolean;
}) {
  return useQuery<AlertsResponse>({
    queryKey: ["meta", "alerts", params],
    queryFn: () =>
      apiFetch<AlertsResponse>(
        buildMetaUrl("alerts", {
          limit: params?.limit,
          offset: params?.offset,
          unreadOnly: params?.unreadOnly,
        })
      ),
    staleTime: 30_000,
  });
}

export type { BrawlerDetailResponse, MapDetailResponse, AlertsResponse };
