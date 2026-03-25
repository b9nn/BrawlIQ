"use client";

import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

interface StarBorderProps {
  children: ReactNode;
  className?: string;
  color?: string;
  speed?: string;
}

export function StarBorder({
  children,
  className,
  color = "#f59e0b",
  speed = "4s",
}: StarBorderProps) {
  return (
    <div className={cn("relative group", className)}>
      {/* Animated border */}
      <div
        className="absolute -inset-[1px] rounded-xl overflow-hidden"
        style={{
          background: `conic-gradient(from 0deg, transparent 0%, ${color} 8%, transparent 16%, transparent 50%, ${color}80 58%, transparent 66%)`,
          animation: `border-rotate ${speed} linear infinite`,
        }}
      >
        <div className="absolute inset-[1px] rounded-xl bg-[var(--bg-surface)]" />
      </div>
      {/* Glow effect */}
      <div
        className="absolute -inset-2 rounded-2xl opacity-20 blur-xl group-hover:opacity-40 transition-opacity duration-500"
        style={{ background: color }}
      />
      <div className="relative rounded-xl">{children}</div>
      <style
        dangerouslySetInnerHTML={{
          __html: `
            @property --angle {
              syntax: '<angle>';
              initial-value: 0deg;
              inherits: false;
            }
          `,
        }}
      />
    </div>
  );
}
