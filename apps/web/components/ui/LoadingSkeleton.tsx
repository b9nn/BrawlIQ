"use client";

import { cn } from "@/lib/utils";

interface LoadingSkeletonProps {
  variant?: "card" | "table-row" | "chart";
  count?: number;
  className?: string;
}

function Pulse({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <div className={cn("rounded-lg bg-white/[0.04] animate-shimmer", className)} style={style} />
  );
}

export function LoadingSkeleton({
  variant = "card",
  count = 1,
  className,
}: LoadingSkeletonProps) {
  const items = Array.from({ length: count }, (_, i) => i);

  if (variant === "chart") {
    return (
      <div className={cn("p-6 rounded-xl glass-card space-y-4", className)}>
        <Pulse className="h-4 w-28" />
        <div className="flex items-end gap-2 h-40">
          {Array.from({ length: 8 }, (_, i) => (
            <Pulse
              key={i}
              className="flex-1 rounded-t-md"
              style={{ height: `${30 + Math.random() * 60}%` } as React.CSSProperties}
            />
          ))}
        </div>
      </div>
    );
  }

  if (variant === "table-row") {
    return (
      <div className={cn("space-y-2", className)}>
        {items.map((i) => (
          <div
            key={i}
            className="flex gap-4 items-center px-4 py-3 rounded-lg"
            style={{ animationDelay: `${i * 60}ms` }}
          >
            <Pulse className="h-8 w-8 rounded-full shrink-0" />
            <Pulse className="h-4 w-28" />
            <Pulse className="h-4 w-14 ml-auto" />
            <Pulse className="h-4 w-14" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3",
        className
      )}
    >
      {items.map((i) => (
        <div
          key={i}
          className="p-4 rounded-xl glass-card"
          style={{ animationDelay: `${i * 50}ms` }}
        >
          <div className="flex items-center gap-3 mb-3">
            <Pulse className="h-10 w-10 rounded-lg shrink-0" />
            <div className="space-y-2 flex-1">
              <Pulse className="h-4 w-20" />
              <Pulse className="h-3 w-14" />
            </div>
          </div>
          <Pulse className="h-2 w-full rounded-full" />
        </div>
      ))}
    </div>
  );
}
