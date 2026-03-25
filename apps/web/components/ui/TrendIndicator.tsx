"use client";

import { cn } from "@/lib/utils";

interface TrendIndicatorProps {
  trend: "rising" | "stable" | "falling";
  showLabel?: boolean;
  className?: string;
}

export function TrendIndicator({
  trend,
  showLabel = true,
  className,
}: TrendIndicatorProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-xs font-semibold",
        trend === "rising" && "text-emerald-400",
        trend === "falling" && "text-red-400",
        trend === "stable" && "text-[var(--text-secondary)]",
        className
      )}
    >
      {trend === "rising" && (
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
          <path
            d="M7 3L11 8H3L7 3Z"
            fill="currentColor"
            className="drop-shadow-[0_0_4px_rgba(34,197,94,0.5)]"
          />
        </svg>
      )}
      {trend === "falling" && (
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
          <path
            d="M7 11L3 6H11L7 11Z"
            fill="currentColor"
            className="drop-shadow-[0_0_4px_rgba(239,68,68,0.5)]"
          />
        </svg>
      )}
      {trend === "stable" && (
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
          <rect x="2" y="6" width="10" height="2" rx="1" fill="currentColor" />
        </svg>
      )}
      {showLabel && (
        <span>
          {trend === "rising" ? "Rising" : trend === "falling" ? "Falling" : "Stable"}
        </span>
      )}
    </span>
  );
}
