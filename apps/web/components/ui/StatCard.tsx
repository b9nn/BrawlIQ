"use client";

import { cn } from "@/lib/utils";
import { TrendIndicator } from "./TrendIndicator";
import { CountUp } from "@/components/reactbits/CountUp";

interface StatCardProps {
  label: string;
  value: number;
  suffix?: string;
  prefix?: string;
  decimals?: number;
  trend?: "rising" | "stable" | "falling";
  className?: string;
}

export function StatCard({
  label,
  value,
  suffix = "",
  prefix = "",
  decimals = 0,
  trend,
  className,
}: StatCardProps) {
  return (
    <div
      className={cn(
        "group p-4 rounded-xl glass-card transition-all duration-300",
        className
      )}
    >
      <p className="text-[11px] font-medium uppercase tracking-widest text-[var(--text-secondary)] mb-2">
        {label}
      </p>
      <p className="text-2xl font-bold text-[var(--text-primary)]">
        <CountUp end={value} suffix={suffix} prefix={prefix} decimals={decimals} />
      </p>
      {trend && <TrendIndicator trend={trend} className="mt-2" />}
    </div>
  );
}
