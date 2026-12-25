"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { HOUR_LABELS } from "@/lib/traffic-templates";

export function TrafficCurveChart({
  curve,
  height = 260,
  title,
}: {
  curve: number[];
  height?: number;
  title?: string;
}) {
  const data = curve.map((rps, hour) => ({
    label: HOUR_LABELS[hour] ?? `${String(hour).padStart(2, "0")}:00`,
    traffic: Number.isFinite(rps) ? rps : 0,
  }));

  return (
    <div className="w-full">
      {title && <h3 className="mb-3 text-sm font-semibold text-slate-800">{title}</h3>}
      <div style={{ width: "100%", height }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
            <defs>
              <linearGradient id="cloudwiseTrafficGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#2563eb" stopOpacity={0.25} />
                <stop offset="95%" stopColor="#2563eb" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11, fill: "#64748b" }}
              interval={2}
              axisLine={{ stroke: "#cbd5e1" }}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 11, fill: "#64748b" }}
              axisLine={false}
              tickLine={false}
              width={44}
              unit=" r/s"
            />
            <Tooltip
              contentStyle={{
                borderRadius: "10px",
                border: "1px solid #cbd5e1",
                fontSize: "12px",
                boxShadow: "0 4px 12px rgba(15, 23, 42, 0.08)",
              }}
              formatter={(value) => [`${Number(value)} req/s`, "Traffic Demand"]}
            />
            <Area
              type="monotone"
              dataKey="traffic"
              stroke="#1d4ed8"
              strokeWidth={2.2}
              fill="url(#cloudwiseTrafficGrad)"
              activeDot={{ r: 5, fill: "#1e3a8a" }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
