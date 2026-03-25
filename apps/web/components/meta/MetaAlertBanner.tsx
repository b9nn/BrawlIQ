"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { useMetaAlerts } from "@/lib/hooks/use-meta";
import { useMetaSocket } from "@/lib/hooks/use-meta-socket";
import { timeAgo } from "@/lib/utils";
import type { MetaAlert } from "@brawliq/shared";

export function MetaAlertBanner() {
  const [dismissed, setDismissed] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [liveCount, setLiveCount] = useState(0);

  const { data } = useMetaAlerts({ limit: 5, unreadOnly: true });

  const handleNewAlert = useCallback((_alert: MetaAlert) => {
    setLiveCount((c) => c + 1);
    setDismissed(false);
  }, []);

  useMetaSocket(handleNewAlert);

  const alerts = data?.alerts ?? [];
  const totalUnread = (data?.total ?? 0) + liveCount;

  if (dismissed || totalUnread === 0) return null;

  return (
    <div className="mb-6 animate-fade-in-up">
      <button
        onClick={() => setExpanded(!expanded)}
        className={cn(
          "w-full flex items-center justify-between px-4 py-3 rounded-xl transition-all duration-300",
          "bg-gradient-to-r from-[var(--accent)]/[0.08] to-purple-500/[0.05]",
          "border border-[var(--accent)]/10 hover:border-[var(--accent)]/20",
          "hover:shadow-[0_0_30px_rgba(99,102,241,0.08)]"
        )}
      >
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className="w-8 h-8 rounded-lg bg-[var(--accent)]/10 flex items-center justify-center">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="text-[var(--accent)]">
                <path d="M8 1L10 6H15L11 9.5L12.5 15L8 11.5L3.5 15L5 9.5L1 6H6L8 1Z" fill="currentColor" />
              </svg>
            </div>
            <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--accent)] text-[9px] font-bold text-white shadow-[0_0_8px_rgba(99,102,241,0.5)]">
              {totalUnread > 9 ? "9+" : totalUnread}
            </span>
          </div>
          <div className="text-left">
            <p className="text-sm font-semibold text-[var(--accent)]">
              Meta Shift Detected
            </p>
            <p className="text-[11px] text-[var(--text-secondary)]">
              {totalUnread} new {totalUnread === 1 ? "alert" : "alerts"} since last check
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <svg
            width="16" height="16" viewBox="0 0 16 16" fill="none"
            className={cn("text-[var(--accent)]/60 transition-transform duration-300", expanded && "rotate-180")}
          >
            <path d="M4 6L8 10L12 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <button
            onClick={(e) => { e.stopPropagation(); setDismissed(true); }}
            className="p-1.5 rounded-lg hover:bg-white/[0.04] text-[var(--text-secondary)] transition-colors"
            aria-label="Dismiss"
          >
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
              <path d="M3 3L9 9M9 3L3 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </button>

      {expanded && alerts.length > 0 && (
        <div className="mt-2 space-y-1.5 animate-fade-in-up">
          {alerts.slice(0, 3).map((alert, i) => (
            <div
              key={alert.alertId}
              className="px-4 py-3 rounded-xl glass-card animate-fade-in-up"
              style={{ animationDelay: `${i * 60}ms` }}
            >
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm text-[var(--text-primary)] leading-relaxed">
                  {alert.description}
                </p>
                <span className="text-[10px] text-[var(--text-secondary)] whitespace-nowrap mt-0.5">
                  {timeAgo(alert.createdAt)}
                </span>
              </div>
              {alert.brawlerId && (
                <Link
                  href={`/meta/brawler/${alert.brawlerId}`}
                  className="inline-flex items-center gap-1 text-[11px] text-[var(--accent)] hover:text-[var(--accent-hover)] mt-1.5 transition-colors"
                >
                  View details
                  <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                    <path d="M3 1L7 5L3 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                  </svg>
                </Link>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
