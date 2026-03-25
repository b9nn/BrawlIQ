"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { GAME_MODES } from "@brawliq/shared";

interface ModeBreakdownChartProps {
  modeBreakdown: Record<
    string,
    { winRate: number; pickRate: number; matches: number }
  >;
}

export function ModeBreakdownChart({
  modeBreakdown,
}: ModeBreakdownChartProps) {
  const data = Object.entries(modeBreakdown)
    .map(([mode, stats]) => ({
      mode: GAME_MODES[mode as keyof typeof GAME_MODES] ?? mode,
      winRate: Math.round(stats.winRate * 1000) / 10,
      matches: stats.matches,
    }))
    .sort((a, b) => b.winRate - a.winRate);

  if (data.length === 0) {
    return (
      <p className="text-sm text-[var(--text-secondary)]">
        No mode breakdown data available
      </p>
    );
  }

  return (
    <div>
      <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-3">
        Win Rate by Mode
      </h3>
      <ResponsiveContainer width="100%" height={data.length * 44 + 20}>
        <BarChart data={data} layout="vertical" margin={{ left: 80, right: 20 }}>
          <XAxis
            type="number"
            domain={[0, 100]}
            tickFormatter={(v) => `${v}%`}
            tick={{ fill: "#9494a8", fontSize: 12 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="mode"
            tick={{ fill: "#e2e2e8", fontSize: 12 }}
            axisLine={false}
            tickLine={false}
            width={75}
          />
          <Tooltip
            contentStyle={{
              background: "#12121a",
              border: "1px solid #1e1e2e",
              borderRadius: 8,
              fontSize: 12,
            }}
            formatter={(value: number) => [`${value}%`, "Win Rate"]}
          />
          <Bar dataKey="winRate" radius={[0, 4, 4, 0]} maxBarSize={28}>
            {data.map((entry, index) => (
              <Cell
                key={index}
                fill={entry.winRate >= 50 ? "#22c55e" : "#ef4444"}
                fillOpacity={0.8}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
