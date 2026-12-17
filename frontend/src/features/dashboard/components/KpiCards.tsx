import { Activity, AlertTriangle, Gauge } from "lucide-react";
import { env } from "../../../config/env";
import type { KpiSummary } from "../types/dashboard.types";

interface KpiCardsProps {
  kpis: KpiSummary;
  daysCount: number;
}

function formatCompactNumber(value: number): string {
  return new Intl.NumberFormat("en-US", {
    notation: value >= 1_000_000 ? "compact" : "standard",
    maximumFractionDigits: value >= 1_000_000 ? 2 : 0,
  }).format(value);
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(value);
}

export function KpiCards({ kpis, daysCount }: KpiCardsProps) {
  const errTone =
    kpis.errorRatePct >= env.thresholds.errorCriticalPct
      ? "text-rose-400"
      : kpis.errorRatePct >= env.thresholds.errorWarningPct
        ? "text-amber-400"
        : "text-emerald-400";

  const p95Tone =
    kpis.weightedP95Ms === null
      ? "text-slate-300"
      : kpis.weightedP95Ms >= env.thresholds.p95CriticalMs
        ? "text-rose-400"
        : kpis.weightedP95Ms >= env.thresholds.p95WarningMs
          ? "text-amber-400"
          : "text-sky-400";

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Total Requests
          </span>
          <Activity className="h-4 w-4 text-sky-400" />
        </div>
        <div className="mt-2 text-3xl font-semibold tracking-tight text-slate-50">
          {formatCompactNumber(kpis.totalRequests)}
        </div>
        <p className="mt-1 text-xs text-slate-400">
          {kpis.totalRequests.toLocaleString("en-US")} requests across {daysCount}{" "}
          {daysCount === 1 ? "day" : "days"}
        </p>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Weighted Error Rate
          </span>
          <AlertTriangle className={`h-4 w-4 ${errTone}`} />
        </div>
        <div className={`mt-2 text-3xl font-semibold tracking-tight ${errTone}`}>
          {kpis.errorRatePct.toFixed(2)}%
        </div>
        <p className="mt-1 text-xs text-slate-400">
          {kpis.totalErrors.toLocaleString("en-US")} total errors (request-weighted)
        </p>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Weighted P95 Latency
          </span>
          <Gauge className={`h-4 w-4 ${p95Tone}`} />
        </div>
        <div className={`mt-2 text-3xl font-semibold tracking-tight ${p95Tone}`}>
          {kpis.weightedP95Ms !== null ? `${kpis.weightedP95Ms.toFixed(1)} ms` : "—"}
        </div>
        <p className="mt-1 text-xs text-slate-400">
          Valid cloud spend: <span className="text-slate-200">{formatCurrency(kpis.totalCostUsd)}</span>
        </p>
      </div>
    </div>
  );
}
