"use client";

import { cn } from "@/lib/utils";

type Tier = "S" | "A" | "B" | "C" | "D" | "F";

interface TierBadgeProps {
  tier: Tier;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const tierStyles: Record<Tier, { bg: string; text: string; glow: string }> = {
  S: {
    bg: "bg-gradient-to-br from-amber-500/20 to-orange-500/10",
    text: "text-amber-400",
    glow: "shadow-[0_0_12px_rgba(245,158,11,0.3)]",
  },
  A: {
    bg: "bg-gradient-to-br from-emerald-500/20 to-green-500/10",
    text: "text-emerald-400",
    glow: "shadow-[0_0_12px_rgba(34,197,94,0.2)]",
  },
  B: {
    bg: "bg-gradient-to-br from-indigo-500/20 to-violet-500/10",
    text: "text-indigo-400",
    glow: "",
  },
  C: {
    bg: "bg-white/[0.06]",
    text: "text-[var(--text-secondary)]",
    glow: "",
  },
  D: {
    bg: "bg-red-500/10",
    text: "text-red-400",
    glow: "",
  },
  F: {
    bg: "bg-white/[0.03]",
    text: "text-[var(--tier-f)]",
    glow: "",
  },
};

const sizes = {
  sm: "text-[10px] px-1.5 py-0.5 rounded",
  md: "text-xs px-2 py-0.5 rounded-md",
  lg: "text-sm px-3 py-1 rounded-lg",
};

export function TierBadge({ tier, size = "md", className }: TierBadgeProps) {
  const style = tierStyles[tier];
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center font-black tracking-wide border border-white/[0.06]",
        style.bg,
        style.text,
        style.glow,
        sizes[size],
        className
      )}
    >
      {tier}
    </span>
  );
}
