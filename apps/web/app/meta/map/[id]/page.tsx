import type { Metadata } from "next";
import { MapDetailClient } from "./MapDetailClient";
import { apiFetch } from "@/lib/api";
import type { MapDetailResponse } from "@/lib/hooks/use-meta";

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { id } = await params;
  try {
    const data = await apiFetch<MapDetailResponse>(
      `/api/v1/meta/map/${id}`
    );
    return {
      title: `${data.mapName} - ${data.mode} | BrawlIQ`,
      description: `Best brawlers for ${data.mapName} (${data.mode}). Top picks ranked by win rate with pick rates and match data.`,
      openGraph: {
        title: `${data.mapName} Meta Stats | BrawlIQ`,
        description: `Top brawlers for ${data.mapName} in ${data.mode}`,
        type: "website",
      },
    };
  } catch {
    return {
      title: "Map Stats | BrawlIQ",
      description: "Map meta statistics and best brawlers",
    };
  }
}

export default async function MapDetailPage({ params }: PageProps) {
  const { id } = await params;
  return <MapDetailClient id={parseInt(id)} />;
}
