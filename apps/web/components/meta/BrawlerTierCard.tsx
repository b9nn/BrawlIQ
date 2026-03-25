"use client";

import Link from "next/link";
import { SpotlightCard } from "@/components/reactbits/SpotlightCard";
import { StarBorder } from "@/components/reactbits/StarBorder";
import { TierBadge } from "@/components/ui/TierBadge";
import { TrendIndicator } from "@/components/ui/TrendIndicator";
import { formatPercent } from "@/lib/utils";
import type { TierListEntry } from "@brawliq/shared";

interface BrawlerTierCardProps {
  entry: TierListEntry;
  rank: number;
}

const spotlightColors: Record<string, string> = {
  S: "rgba(245, 158, 11, 0.12)",
  A: "rgba(34, 197, 94, 0.10)",
  B: "rgba(99, 102, 241, 0.10)",
  C: "rgba(148, 148, 168, 0.06)",
  D: "rgba(239, 68, 68, 0.08)",
  F: "rgba(100, 100, 120, 0.04)",
};

function CardInner({ entry, rank }: BrawlerTierCardProps) {
  return (
    <Link
      href={`/meta/brawler/${entry.brawlerId}`}
      className="block p-3.5 group/card"
    >
      <div className="flex items-center gap-3">
        {/* Rank number */}
        <span className="text-xs font-bold text-[var(--text-secondary)]/50 w-5 text-right tabular-nums">
          {rank}
        </span>

        {/* Brawler avatar placeholder */}
        <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-white/[0.06] to-white/[0.02] flex items-center justify-center shrink-0 group-hover/card:scale-105 transition-transform duration-300">
          <span className="text-base font-black text-[var(--text-secondary)]/60">
            {entry.brawlerName.charAt(0)}
          </span>
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-sm text-[var(--text-primary)] truncate group-hover/card:text-white transition-colors">
              {entry.brawlerName}
            </span>
            <TierBadge tier={entry.tier} size="sm" />
          </div>
          <div className="flex items-center gap-2 mt-0.5">
            <TrendIndicator trend={entry.trend} showLabel={false} />
          </div>
        </div>

        {/* Stats */}
        <div className="text-right shrink-0">
          <p className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
            {formatPercent(entry.winRate)}
          </p>
          <p className="text-[10px] text-[var(--text-secondary)] tabular-nums">
            {formatPercent(entry.pickRate)} pick
          </p>
        </div>
      </div>
    </Link>
  );
}

export function BrawlerTierCard({ entry, rank }: BrawlerTierCardProps) {
  const spotlight = spotlightColors[entry.tier] ?? spotlightColors.C;

  if (entry.tier === "S") {
    return (
      <StarBorder>
        <SpotlightCard spotlightColor={spotlight}>
          <CardInner entry={entry} rank={rank} />
        </SpotlightCard>
      </StarBorder>
    );
  }

  return (
    <SpotlightCard spotlightColor={spotlight}>
      <CardInner entry={entry} rank={rank} />
    </SpotlightCard>
  );
}
