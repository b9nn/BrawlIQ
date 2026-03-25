"use client";

import Link from "next/link";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { TierBadge } from "@/components/ui/TierBadge";
import { TrendIndicator } from "@/components/ui/TrendIndicator";
import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { ErrorState } from "@/components/ui/ErrorState";
import { SpotlightCard } from "@/components/reactbits/SpotlightCard";
import { StarBorder } from "@/components/reactbits/StarBorder";
import { GradientText } from "@/components/reactbits/GradientText";
import { ModeBreakdownChart } from "@/components/meta/ModeBreakdownChart";
import { SynergyCounterList } from "@/components/meta/SynergyCounterList";
import { WinRateTrendChart } from "@/components/meta/WinRateTrendChart";
import { useBrawlerDetail } from "@/lib/hooks/use-meta";
import { formatPercent, timeAgo } from "@/lib/utils";

interface BrawlerDetailClientProps {
  id: number;
}

export function BrawlerDetailClient({ id }: BrawlerDetailClientProps) {
  const { data, isLoading, error, refetch } = useBrawlerDetail(id);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton variant="card" count={4} />
        <LoadingSkeleton variant="chart" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <ErrorState
        message="Failed to load brawler data"
        onRetry={() => refetch()}
      />
    );
  }

  const heroCard = (
    <SpotlightCard
      spotlightColor={
        data.tier === "S"
          ? "rgba(245, 158, 11, 0.12)"
          : "rgba(99, 102, 241, 0.10)"
      }
    >
      <div className="p-6 md:p-8">
        <div className="flex items-center gap-5">
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-white/[0.08] to-white/[0.02] flex items-center justify-center text-3xl font-black text-[var(--text-secondary)]/40 shrink-0">
            {data.brawlerName.charAt(0)}
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl md:text-3xl font-black">
                <GradientText>
                  {data.brawlerName}
                </GradientText>
              </h1>
              <TierBadge tier={data.tier} size="lg" />
            </div>
            <div className="flex items-center gap-4 mt-2">
              <TrendIndicator trend={data.trend} />
              <span className="text-sm text-[var(--text-secondary)]">
                {formatPercent(data.overall.winRate)} win rate
              </span>
            </div>
          </div>
        </div>
      </div>
    </SpotlightCard>
  );

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Back link */}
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

      {/* Hero card */}
      {data.tier === "S" ? <StarBorder>{heroCard}</StarBorder> : heroCard}

      {/* Stats grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard
          label="Win Rate"
          value={data.overall.winRate * 100}
          suffix="%"
          decimals={1}
          trend={data.trend}
        />
        <StatCard
          label="Pick Rate"
          value={data.overall.pickRate * 100}
          suffix="%"
          decimals={1}
        />
        <StatCard
          label="Matches"
          value={data.overall.matches}
        />
        <StatCard
          label="Avg Trophies"
          value={data.overall.avgTrophies ?? 0}
        />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SpotlightCard>
          <div className="p-5">
            <ModeBreakdownChart modeBreakdown={data.modeBreakdown} />
          </div>
        </SpotlightCard>
        <SpotlightCard>
          <div className="p-5">
            <WinRateTrendChart data={[]} />
          </div>
        </SpotlightCard>
      </div>

      {/* Synergies & Counters */}
      <SpotlightCard>
        <div className="p-5">
          <SynergyCounterList
            synergies={data.overall.synergies}
            counters={data.overall.counters}
          />
        </div>
      </SpotlightCard>

      <p className="text-[10px] text-[var(--text-secondary)]/60 text-right">
        Last updated {timeAgo(data.lastUpdated)}
      </p>
    </div>
  );
}
