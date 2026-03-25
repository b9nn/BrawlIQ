"use client";

import { useState } from "react";
import Link from "next/link";
import { cn, formatPercent, formatNumber } from "@/lib/utils";

interface TopBrawler {
  brawlerId: number;
  brawlerName: string;
  winRate: number;
  pickRate: number;
  matches: number;
}

interface TopBrawlersTableProps {
  brawlers: TopBrawler[];
}

type SortKey = "winRate" | "pickRate" | "matches";

export function TopBrawlersTable({ brawlers }: TopBrawlersTableProps) {
  const [sortBy, setSortBy] = useState<SortKey>("winRate");
  const [sortDesc, setSortDesc] = useState(true);

  const sorted = [...brawlers].sort((a, b) => {
    const diff = a[sortBy] - b[sortBy];
    return sortDesc ? -diff : diff;
  });

  const handleSort = (key: SortKey) => {
    if (sortBy === key) setSortDesc(!sortDesc);
    else { setSortBy(key); setSortDesc(true); }
  };

  const SortHeader = ({ label, sortKey }: { label: string; sortKey: SortKey }) => (
    <button
      onClick={() => handleSort(sortKey)}
      className={cn(
        "flex items-center gap-1 text-[10px] font-semibold uppercase tracking-widest transition-colors",
        sortBy === sortKey ? "text-[var(--accent)]" : "text-[var(--text-secondary)]/60 hover:text-[var(--text-secondary)]"
      )}
    >
      {label}
      {sortBy === sortKey && (
        <svg width="8" height="8" viewBox="0 0 8 8" fill="currentColor">
          {sortDesc ? <path d="M4 6L1 2H7L4 6Z" /> : <path d="M4 2L7 6H1L4 2Z" />}
        </svg>
      )}
    </button>
  );

  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="border-b border-white/[0.04]">
            <th className="text-left py-2.5 px-3 text-[10px] font-semibold uppercase tracking-widest text-[var(--text-secondary)]/60 w-10">#</th>
            <th className="text-left py-2.5 px-3 text-[10px] font-semibold uppercase tracking-widest text-[var(--text-secondary)]/60">Brawler</th>
            <th className="text-right py-2.5 px-3"><SortHeader label="Win Rate" sortKey="winRate" /></th>
            <th className="text-right py-2.5 px-3"><SortHeader label="Pick Rate" sortKey="pickRate" /></th>
            <th className="text-right py-2.5 px-3 hidden sm:table-cell"><SortHeader label="Matches" sortKey="matches" /></th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((brawler, index) => (
            <tr
              key={brawler.brawlerId}
              className={cn(
                "border-b border-white/[0.02] hover:bg-white/[0.02] transition-colors animate-fade-in-up",
                index < 3 && "bg-white/[0.01]"
              )}
              style={{ animationDelay: `${index * 25}ms` }}
            >
              <td className="py-3 px-3">
                <span className={cn(
                  "text-xs font-bold tabular-nums",
                  index === 0 && "text-amber-400",
                  index === 1 && "text-gray-300",
                  index === 2 && "text-amber-600",
                  index > 2 && "text-[var(--text-secondary)]/40"
                )}>
                  {index + 1}
                </span>
              </td>
              <td className="py-3 px-3">
                <Link
                  href={`/meta/brawler/${brawler.brawlerId}`}
                  className="flex items-center gap-2.5 group"
                >
                  <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-white/[0.06] to-white/[0.02] flex items-center justify-center text-xs font-bold text-[var(--text-secondary)]/50 group-hover:scale-105 transition-transform">
                    {brawler.brawlerName.charAt(0)}
                  </div>
                  <span className="text-sm font-medium text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
                    {brawler.brawlerName}
                  </span>
                </Link>
              </td>
              <td className="py-3 px-3 text-right">
                <div className="flex items-center justify-end gap-2">
                  {/* Mini bar */}
                  <div className="hidden md:block w-16 h-1.5 rounded-full bg-white/[0.04] overflow-hidden">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all",
                        brawler.winRate >= 0.55 ? "bg-amber-400" :
                        brawler.winRate >= 0.5 ? "bg-emerald-400" : "bg-red-400"
                      )}
                      style={{ width: `${Math.min(brawler.winRate * 100, 100)}%` }}
                    />
                  </div>
                  <span className={cn(
                    "text-sm font-semibold tabular-nums",
                    brawler.winRate >= 0.55 ? "text-amber-400" :
                    brawler.winRate >= 0.5 ? "text-emerald-400" : "text-red-400"
                  )}>
                    {formatPercent(brawler.winRate)}
                  </span>
                </div>
              </td>
              <td className="py-3 px-3 text-right text-xs text-[var(--text-secondary)] tabular-nums">
                {formatPercent(brawler.pickRate)}
              </td>
              <td className="py-3 px-3 text-right text-xs text-[var(--text-secondary)] tabular-nums hidden sm:table-cell">
                {formatNumber(brawler.matches)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
