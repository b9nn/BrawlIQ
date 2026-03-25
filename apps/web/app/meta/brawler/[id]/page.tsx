import type { Metadata } from "next";
import { BrawlerDetailClient } from "./BrawlerDetailClient";
import { apiFetch } from "@/lib/api";
import type { BrawlerDetailResponse } from "@/lib/hooks/use-meta";

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { id } = await params;
  try {
    const data = await apiFetch<BrawlerDetailResponse>(
      `/api/v1/meta/brawler/${id}`
    );
    return {
      title: `${data.brawlerName} Meta Stats | BrawlIQ`,
      description: `${data.brawlerName} has a ${(data.overall.winRate * 100).toFixed(1)}% win rate. ${data.tier} tier, ${data.trend} trend. View synergies, counters, and mode breakdown.`,
      openGraph: {
        title: `${data.brawlerName} Meta Stats | BrawlIQ`,
        description: `${data.brawlerName} - ${data.tier} tier with ${(data.overall.winRate * 100).toFixed(1)}% win rate`,
        type: "website",
      },
    };
  } catch {
    return {
      title: "Brawler Stats | BrawlIQ",
      description: "Brawler meta statistics and analysis",
    };
  }
}

export default async function BrawlerDetailPage({ params }: PageProps) {
  const { id } = await params;
  return <BrawlerDetailClient id={parseInt(id)} />;
}
