import { RotateCcw, ShieldAlert } from "lucide-react";
import type { DashboardFilterMeta, DataQualitySummary } from "../types/dashboard.types";
import type { DashboardFilters } from "../hooks/useDashboardData";

interface FilterBarProps {
  meta: DashboardFilterMeta | null;
  filters: DashboardFilters;
  dataQuality?: DataQualitySummary;
  onServiceChange: (service: string) => void;
  onDateChange: (from: string, to: string) => void;
  onReset: () => void;
  onToggleQuality: () => void;
}

export function FilterBar({
  meta,
  filters,
  dataQuality,
  onServiceChange,
  onDateChange,
  onReset,
  onToggleQuality,
}: FilterBarProps) {
  const isFiltered =
    meta !== null &&
    (filters.service !== "all" || filters.from !== meta.minDate || filters.to !== meta.maxDate);

  const issueCount = dataQuality
    ? dataQuality.exactDuplicateCount +
      dataQuality.conflictingDuplicateCount +
      dataQuality.invalidCostCount +
      dataQuality.missingLatencyCount +
      dataQuality.missingServiceDayCount
    : 0;

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-4 lg:flex-row lg:items-end lg:justify-between">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:flex lg:items-end lg:gap-4">
        <label className="flex flex-col gap-1 text-xs font-medium text-slate-400">
          Service
          <select
            value={filters.service}
            onChange={(e) => onServiceChange(e.target.value)}
            className="h-9 rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-slate-100 focus:border-sky-500 focus:outline-none"
          >
            <option value="all">All Services ({meta?.services.length ?? 0})</option>
            {meta?.services.map((service) => (
              <option key={service} value={service}>
                {service}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-xs font-medium text-slate-400">
          From
          <input
            type="date"
            value={filters.from}
            min={meta?.minDate}
            max={filters.to || meta?.maxDate}
            onChange={(e) => onDateChange(e.target.value, filters.to)}
            className="h-9 rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-slate-100 focus:border-sky-500 focus:outline-none"
          />
        </label>

        <label className="flex flex-col gap-1 text-xs font-medium text-slate-400">
          To
          <input
            type="date"
            value={filters.to}
            min={filters.from || meta?.minDate}
            max={meta?.maxDate}
            onChange={(e) => onDateChange(filters.from, e.target.value)}
            className="h-9 rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-slate-100 focus:border-sky-500 focus:outline-none"
          />
        </label>

        {isFiltered && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        )}
      </div>

      {dataQuality && (
        <button
          type="button"
          onClick={onToggleQuality}
          className="inline-flex h-9 items-center gap-2 self-start rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 text-xs font-medium text-amber-300 transition hover:bg-amber-500/20 lg:self-auto"
        >
          <ShieldAlert className="h-4 w-4" />
          <span>
            {dataQuality.cleanRecordCount}/{dataQuality.rawRecordCount} clean rows · {issueCount}{" "}
            data-quality findings
          </span>
        </button>
      )}
    </div>
  );
}
