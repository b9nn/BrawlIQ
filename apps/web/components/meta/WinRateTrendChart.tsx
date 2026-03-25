"use client";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Area,
} from "recharts";

interface WinRateTrendChartProps {
  data: Array<{ time: string; winRate: number }>;
}

export function WinRateTrendChart({ data }: WinRateTrendChartProps) {
  if (data.length === 0) {
    return (
      <div className="p-6 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] text-center">
        <p className="text-sm text-[var(--text-secondary)]">
          Historical trend data coming soon
        </p>
      </div>
    );
  }

  const chartData = data.map((d) => ({
    ...d,
    winRatePct: Math.round(d.winRate * 1000) / 10,
  }));

  return (
    <div>
      <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-3">
        Win Rate Trend
      </h3>
      <ResponsiveContainer width="100%" height={200}>
        <LineChart data={chartData}>
          <defs>
            <linearGradient id="winRateGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
            </linearGradient>
          </defs>
          <XAxis
            dataKey="time"
            tick={{ fill: "#9494a8", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            domain={["auto", "auto"]}
            tickFormatter={(v) => `${v}%`}
            tick={{ fill: "#9494a8", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            width={45}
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
          <Area
            type="monotone"
            dataKey="winRatePct"
            fill="url(#winRateGradient)"
            stroke="none"
          />
          <Line
            type="monotone"
            dataKey="winRatePct"
            stroke="#6366f1"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4, fill: "#6366f1" }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
