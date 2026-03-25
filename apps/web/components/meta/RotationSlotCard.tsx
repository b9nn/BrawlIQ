"use client";

import Link from "next/link";
import { SpotlightCard } from "@/components/reactbits/SpotlightCard";
import { formatPercent, timeUntil } from "@/lib/utils";
import type { RotationSlot } from "@brawliq/shared";

interface RotationSlotWithMapId extends RotationSlot {
  mapId?: number;
}

interface RotationSlotCardProps {
  slot: RotationSlotWithMapId;
}

export function RotationSlotCard({ slot }: RotationSlotCardProps) {
  const remaining = timeUntil(slot.endTime);

  return (
    <SpotlightCard spotlightColor="rgba(139, 92, 246, 0.08)">
      <div className="p-3.5">
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-sm font-bold text-[var(--text-primary)]">
            {slot.mode}
          </span>
          <div className="flex items-center gap-2">
            {slot.isRanked && (
              <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-gradient-to-r from-[var(--accent)]/20 to-purple-500/20 text-[var(--accent)] tracking-wider">
                RANKED
              </span>
            )}
            <span className="text-[10px] text-[var(--text-secondary)] tabular-nums">
              {remaining}
            </span>
          </div>
        </div>

        {slot.mapId ? (
          <Link
            href={`/meta/map/${slot.mapId}`}
            className="text-xs text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors mb-3 block"
          >
            {slot.mapName} →
          </Link>
        ) : (
          <p className="text-xs text-[var(--text-secondary)] mb-3">
            {slot.mapName}
          </p>
        )}

        {slot.bestBrawlers && slot.bestBrawlers.length > 0 && (
          <div>
            <p className="text-[9px] uppercase tracking-[0.15em] text-[var(--text-secondary)]/60 mb-1.5 font-semibold">
              Best Picks
            </p>
            <div className="flex flex-wrap gap-1.5">
              {slot.bestBrawlers.slice(0, 3).map((b) => (
                <Link
                  key={b.brawlerId}
                  href={`/meta/brawler/${b.brawlerId}`}
                  className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-white/[0.03] border border-white/[0.04] text-[11px] hover:border-[var(--accent)]/20 hover:bg-[var(--accent)]/[0.04] transition-all"
                >
                  <span className="text-[var(--text-primary)] font-medium">
                    {b.brawlerName}
                  </span>
                  <span className="text-emerald-400 font-semibold tabular-nums">
                    {formatPercent(b.winRate)}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </SpotlightCard>
  );
}
