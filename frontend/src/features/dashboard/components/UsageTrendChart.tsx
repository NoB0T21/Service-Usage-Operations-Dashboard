import { useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DailySeriesPoint } from "../types/dashboard.types";

type ChartMetric = "requests" | "errorRatePct" | "weightedP95Ms" | "costUsd";

interface UsageTrendChartProps {
  series: DailySeriesPoint[];
  selectedService: string;
}

const METRIC_CONFIG: Record<
  ChartMetric,
  { label: string; color: string; format: (v: number) => string }
> = {
  requests: {
    label: "Requests",
    color: "#38bdf8",
    format: (v) =>
      v >= 1_000_000
        ? `${(v / 1_000_000).toFixed(2)}M`
        : v >= 1_000
          ? `${(v / 1_000).toFixed(0)}k`
          : String(v),
  },
  errorRatePct: {
    label: "Error Rate (%)",
    color: "#fb7185",
    format: (v) => `${v.toFixed(2)}%`,
  },
  weightedP95Ms: {
    label: "P95 Latency (ms)",
    color: "#fbbf24",
    format: (v) => `${v.toFixed(0)} ms`,
  },
  costUsd: {
    label: "Spend (USD)",
    color: "#34d399",
    format: (v) => `$${v.toFixed(2)}`,
  },
};

export function UsageTrendChart({ series, selectedService }: UsageTrendChartProps) {
  const [metric, setMetric] = useState<ChartMetric>("errorRatePct");
  const config = METRIC_CONFIG[metric];

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-100">
            Daily Operational Trend
            <span className="ml-2 text-xs font-normal text-slate-400">
              ({selectedService === "all" ? "All services" : selectedService})
            </span>
          </h2>
          <p className="text-xs text-slate-400">
            Chronologically sorted daily metrics; missing latency days are omitted rather than zeroed.
          </p>
        </div>

        <div className="flex flex-wrap gap-1 rounded-lg border border-slate-800 bg-slate-950 p-1">
          {(Object.keys(METRIC_CONFIG) as ChartMetric[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setMetric(key)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                metric === key
                  ? "bg-slate-800 text-slate-100"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {METRIC_CONFIG[key].label}
            </button>
          ))}
        </div>
      </div>

      {series.length === 0 ? (
        <div className="flex h-64 items-center justify-center text-sm text-slate-400">
          No records match the selected filters.
        </div>
      ) : (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={series} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="metricFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={config.color} stopOpacity={0.35} />
                  <stop offset="95%" stopColor={config.color} stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis
                dataKey="date"
                tick={{ fill: "#94a3b8", fontSize: 11 }}
                tickFormatter={(d: string) => d.slice(5)}
                stroke="#334155"
              />
              <YAxis
                tick={{ fill: "#94a3b8", fontSize: 11 }}
                tickFormatter={(v: number) => config.format(v)}
                stroke="#334155"
                width={68}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#0f172a",
                  borderColor: "#334155",
                  borderRadius: "0.5rem",
                  color: "#f8fafc",
                  fontSize: "12px",
                }}
                formatter={(value: number) => [config.format(value), config.label]}
                labelFormatter={(label: string) => `Date: ${label}`}
              />
              <Area
                type="monotone"
                dataKey={metric}
                stroke={config.color}
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#metricFill)"
                connectNulls={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
