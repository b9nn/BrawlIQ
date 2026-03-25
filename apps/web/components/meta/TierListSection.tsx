"use client";

import { AnimatedList } from "@/components/reactbits/AnimatedList";
import { GradientText } from "@/components/reactbits/GradientText";
import { BrawlerTierCard } from "./BrawlerTierCard";
import type { TierListEntry } from "@brawliq/shared";

type Tier = "S" | "A" | "B" | "C" | "D" | "F";

interface TierListSectionProps {
  tierList: TierListEntry[];
}

const tierOrder: Tier[] = ["S", "A", "B", "C", "D", "F"];

const tierConfig: Record<Tier, { label: string; from: string; to: string; emoji: string }> = {
  S: { label: "S Tier", from: "#f59e0b", to: "#f97316", emoji: "👑" },
  A: { label: "A Tier", from: "#22c55e", to: "#10b981", emoji: "🔥" },
  B: { label: "B Tier", from: "#6366f1", to: "#8b5cf6", emoji: "✦" },
  C: { label: "C Tier", from: "#94a3b8", to: "#64748b", emoji: "•" },
  D: { label: "D Tier", from: "#ef4444", to: "#dc2626", emoji: "↓" },
  F: { label: "F Tier", from: "#475569", to: "#334155", emoji: "✕" },
};

export function TierListSection({ tierList }: TierListSectionProps) {
  const grouped = tierOrder
    .map((tier) => ({
      tier,
      entries: tierList.filter((e) => e.tier === tier),
    }))
    .filter((g) => g.entries.length > 0);

  let globalRank = 0;

  return (
    <div className="space-y-8">
      {grouped.map((group) => {
        const config = tierConfig[group.tier];
        return (
          <div key={group.tier}>
            {/* Tier header */}
            <div className="flex items-center gap-3 mb-4">
              <div
                className="w-10 h-10 rounded-lg flex items-center justify-center text-lg shrink-0"
                style={{
                  background: `linear-gradient(135deg, ${config.from}20, ${config.to}10)`,
                }}
              >
                {config.emoji}
              </div>
              <div>
                <h3 className="text-base font-bold">
                  <GradientText from={config.from} to={config.to}>
                    {config.label}
                  </GradientText>
                </h3>
                <p className="text-[10px] text-[var(--text-secondary)]">
                  {group.entries.length} brawler{group.entries.length !== 1 ? "s" : ""}
                </p>
              </div>
            </div>

            {/* Cards grid */}
            <AnimatedList staggerDelay={30}>
              {group.entries.map((entry) => {
                globalRank++;
                return (
                  <div key={entry.brawlerId} className="mb-2">
                    <BrawlerTierCard entry={entry} rank={globalRank} />
                  </div>
                );
              })}
            </AnimatedList>
          </div>
        );
      })}
    </div>
  );
}
