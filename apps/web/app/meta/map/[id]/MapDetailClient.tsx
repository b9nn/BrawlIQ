"use client";

import Link from "next/link";
import { PageHeader } from "@/components/layout/PageHeader";
import { TopBrawlersTable } from "@/components/meta/TopBrawlersTable";
import { SpotlightCard } from "@/components/reactbits/SpotlightCard";
import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { ErrorState } from "@/components/ui/ErrorState";
import { useMapDetail } from "@/lib/hooks/use-meta";
import { timeAgo } from "@/lib/utils";

interface MapDetailClientProps {
  id: number;
}

export function MapDetailClient({ id }: MapDetailClientProps) {
  const { data, isLoading, error, refetch } = useMapDetail(id);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton variant="card" count={1} />
        <LoadingSkeleton variant="table-row" count={10} />
      </div>
    );
  }

  if (error || !data) {
    return (
      <ErrorState
        message="Failed to load map data"
        onRetry={() => refetch()}
      />
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <Link
        href="/meta"
        className="inline-flex items-center gap-1.5 text-sm text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors group"
      >
        <svg
          width="16" height="16" viewBox="0 0 16 16" fill="none"
          className="group-hover:-translate-x-0.5 transition-transform"
        >
          <path d="M10 12L6 8L10 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        Back to Meta
      </Link>

      {/* Hero */}
      <SpotlightCard spotlightColor="rgba(139, 92, 246, 0.10)">
        <div className="p-6 md:p-8">
          <PageHeader
            title={data.mapName}
            subtitle={`${data.mode}${data.environment ? ` · ${data.environment}` : ""}`}
          />
          <div className="flex items-center gap-3 mt-2">
            <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-md bg-purple-500/10 text-purple-400">
              {data.mode}
            </span>
            {data.environment && (
              <span className="text-[10px] text-[var(--text-secondary)]">
                {data.environment}
              </span>
            )}
          </div>
        </div>
      </SpotlightCard>

      {/* Top brawlers */}
      <SpotlightCard>
        <div className="p-5">
          <h2 className="text-base font-bold text-[var(--text-primary)] mb-4">
            Top Brawlers
          </h2>
          <TopBrawlersTable brawlers={data.topBrawlers} />
        </div>
      </SpotlightCard>

      <p className="text-[10px] text-[var(--text-secondary)]/60 text-right">
        Last updated {timeAgo(data.lastUpdated)}
      </p>
    </div>
  );
}
