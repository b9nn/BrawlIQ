"use client";

import Link from "next/link";
import { GradientText } from "@/components/reactbits/GradientText";
import { formatPercent } from "@/lib/utils";

interface SynergyCounterListProps {
  synergies: Record<string, number>;
  counters: Record<string, number>;
}

function PairList({
  title,
  pairs,
  gradientFrom,
  gradientTo,
  emoji,
}: {
  title: string;
  pairs: Array<[string, number]>;
  gradientFrom: string;
  gradientTo: string;
  emoji: string;
}) {
  if (pairs.length === 0) {
    return (
      <div>
        <h4 className="text-sm font-bold mb-3">
          <GradientText from={gradientFrom} to={gradientTo}>
            {emoji} {title}
          </GradientText>
        </h4>
        <p className="text-xs text-[var(--text-secondary)]/60 px-3 py-6 text-center rounded-lg bg-white/[0.02]">
          Not enough data yet
        </p>
      </div>
    );
  }

  return (
    <div>
      <h4 className="text-sm font-bold mb-3">
        <GradientText from={gradientFrom} to={gradientTo}>
          {emoji} {title}
        </GradientText>
      </h4>
      <div className="space-y-1">
        {pairs.map(([brawlerId, score], i) => (
          <Link
            key={brawlerId}
            href={`/meta/brawler/${brawlerId}`}
            className="flex items-center justify-between px-3 py-2.5 rounded-lg hover:bg-white/[0.03] transition-all group animate-fade-in-up"
            style={{ animationDelay: `${i * 40}ms` }}
          >
            <div className="flex items-center gap-2.5">
              <span className="text-[10px] font-bold text-[var(--text-secondary)]/30 w-4 tabular-nums">
                {i + 1}
              </span>
              <div className="w-7 h-7 rounded-lg bg-white/[0.04] flex items-center justify-center text-[10px] font-bold text-[var(--text-secondary)]/50 group-hover:scale-105 transition-transform">
                {brawlerId.charAt(0)}
              </div>
              <span className="text-sm text-[var(--text-primary)] group-hover:text-white transition-colors">
                Brawler {brawlerId}
              </span>
            </div>
            <span
              className="text-sm font-semibold tabular-nums"
              style={{ color: gradientFrom }}
            >
              {formatPercent(score)}
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function SynergyCounterList({
  synergies,
  counters,
}: SynergyCounterListProps) {
  const topSynergies = Object.entries(synergies)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 5);

  const topCounters = Object.entries(counters)
    .sort(([, a], [, b]) => a - b)
    .slice(0, 5);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
      <PairList
        title="Best Synergies"
        pairs={topSynergies}
        gradientFrom="#22c55e"
        gradientTo="#10b981"
        emoji="🤝"
      />
      <PairList
        title="Worst Counters"
        pairs={topCounters}
        gradientFrom="#ef4444"
        gradientTo="#dc2626"
        emoji="⚔️"
      />
    </div>
  );
}
