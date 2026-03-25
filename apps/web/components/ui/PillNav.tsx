"use client";

import { cn } from "@/lib/utils";

interface PillNavItem {
  label: string;
  value: string;
}

interface PillNavProps {
  items: PillNavItem[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

export function PillNav({ items, value, onChange, className }: PillNavProps) {
  return (
    <div
      className={cn(
        "inline-flex gap-0.5 p-0.5 rounded-lg bg-white/[0.03] border border-white/[0.04] overflow-x-auto",
        className
      )}
    >
      {items.map((item) => {
        const isActive = value === item.value;
        return (
          <button
            key={item.value}
            onClick={() => onChange(item.value)}
            className={cn(
              "relative px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-all duration-200",
              isActive
                ? "bg-[var(--accent)] text-white shadow-[0_0_16px_rgba(99,102,241,0.3)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/[0.04]"
            )}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
