"use client";

import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

interface ShinyTextProps {
  children: ReactNode;
  className?: string;
  shimmerWidth?: number;
}

export function ShinyText({
  children,
  className,
  shimmerWidth = 100,
}: ShinyTextProps) {
  return (
    <span
      className={cn(
        "inline-block bg-clip-text text-transparent",
        className
      )}
      style={{
        backgroundImage: `linear-gradient(
          90deg,
          var(--text-secondary) 0%,
          var(--text-primary) 40%,
          rgba(255,255,255,0.9) 50%,
          var(--text-primary) 60%,
          var(--text-secondary) 100%
        )`,
        backgroundSize: `${shimmerWidth}% 100%`,
        animation: "shimmer 3s ease-in-out infinite",
      }}
    >
      {children}
    </span>
  );
}
