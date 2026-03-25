"use client";

import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

interface GradientTextProps {
  children: ReactNode;
  className?: string;
  from?: string;
  via?: string;
  to?: string;
  animate?: boolean;
}

export function GradientText({
  children,
  className,
  from = "#6366f1",
  via,
  to = "#a78bfa",
  animate = false,
}: GradientTextProps) {
  const gradient = via
    ? `linear-gradient(135deg, ${from}, ${via}, ${to})`
    : `linear-gradient(135deg, ${from}, ${to})`;

  return (
    <span
      className={cn(
        "bg-clip-text text-transparent",
        animate && "animate-shimmer",
        className
      )}
      style={{
        backgroundImage: animate
          ? `linear-gradient(90deg, ${from}, ${to}, ${from})`
          : gradient,
        backgroundSize: animate ? "200% 100%" : undefined,
      }}
    >
      {children}
    </span>
  );
}
