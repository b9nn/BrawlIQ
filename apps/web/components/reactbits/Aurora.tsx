"use client";

import { cn } from "@/lib/utils";

interface AuroraProps {
  className?: string;
}

export function Aurora({ className }: AuroraProps) {
  return (
    <div className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
      {/* Primary aurora blob */}
      <div
        className="absolute -top-1/4 -left-1/4 w-3/4 h-3/4 rounded-full opacity-[0.07] blur-[120px]"
        style={{
          background: "radial-gradient(ellipse, #6366f1, transparent 70%)",
          animation: "aurora-drift 25s ease-in-out infinite",
        }}
      />
      {/* Secondary blob */}
      <div
        className="absolute -bottom-1/4 -right-1/4 w-2/3 h-2/3 rounded-full opacity-[0.05] blur-[100px]"
        style={{
          background: "radial-gradient(ellipse, #8b5cf6, transparent 70%)",
          animation: "aurora-drift 30s ease-in-out infinite reverse",
        }}
      />
      {/* Accent blob */}
      <div
        className="absolute top-1/3 left-1/2 w-1/2 h-1/2 rounded-full opacity-[0.04] blur-[80px]"
        style={{
          background: "radial-gradient(ellipse, #22c55e, transparent 70%)",
          animation: "aurora-drift 20s ease-in-out infinite 5s",
        }}
      />
      {/* Subtle noise texture overlay */}
      <div className="absolute inset-0 opacity-[0.015]"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`,
        }}
      />
    </div>
  );
}
