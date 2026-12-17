import { ChevronDown, ChevronUp, ShieldCheck } from "lucide-react";
import { useState } from "react";
import type { DataQualitySummary } from "../types/dashboard.types";

interface DataQualityPanelProps {
  dataQuality: DataQualitySummary;
  isOpen: boolean;
  onToggle: () => void;
}

export function DataQualityPanel({ dataQuality, isOpen, onToggle }: DataQualityPanelProps) {
  const [showAllWarnings, setShowAllWarnings] = useState(false);

  const summaryCounters = [
    { label: "Exact Duplicates Removed", value: dataQuality.exactDuplicateCount },
    { label: "Conflicting Quarantined", value: dataQuality.quarantinedCount },
    { label: "Invalid Negative Costs", value: dataQuality.invalidCostCount },
    { label: "Missing P95 Latency", value: dataQuality.missingLatencyCount },
    { label: "Missing Service-Days", value: dataQuality.missingServiceDayCount },
    { label: "Normalized Names", value: dataQuality.normalizedServiceNameCount },
  ];

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center justify-between text-left"
      >
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-sky-400" />
          <span className="text-sm font-semibold text-slate-100">
            Data Quality &amp; Cleaning Audit
          </span>
          <span className="text-xs text-slate-400">
            ({dataQuality.cleanRecordCount} clean / {dataQuality.rawRecordCount} raw records)
          </span>
        </div>
        {isOpen ? (
          <ChevronUp className="h-4 w-4 text-slate-400" />
        ) : (
          <ChevronDown className="h-4 w-4 text-slate-400" />
        )}
      </button>

      {isOpen && (
        <div className="mt-4 space-y-4 border-t border-slate-800 pt-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {summaryCounters.map((item) => (
              <div
                key={item.label}
                className="rounded-lg border border-slate-800 bg-slate-950/70 p-3"
              >
                <div className="text-lg font-semibold text-slate-100">{item.value}</div>
                <div className="text-[11px] text-slate-400">{item.label}</div>
              </div>
            ))}
          </div>

          {dataQuality.missingServiceDays.length > 0 && (
            <div className="rounded-lg border border-amber-500/20 bg-amber-950/15 p-3 text-xs text-amber-200">
              <span className="font-semibold">Missing service-day combinations:</span>{" "}
              {dataQuality.missingServiceDays.map((m) => `${m.service} (${m.date})`).join(", ")}
            </div>
          )}

          {dataQuality.quarantinedRecords.length > 0 && (
            <div className="rounded-lg border border-rose-500/20 bg-rose-950/15 p-3 text-xs text-rose-200">
              <div className="font-semibold">Quarantined records (not inferred or merged):</div>
              <ul className="mt-1 list-disc space-y-1 pl-4">
                {dataQuality.quarantinedRecords.map((q) => (
                  <li key={q.key + q.raw.requests} className="font-mono text-[11px]">
                    {q.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-300">
                Warnings ({dataQuality.warnings.length})
              </span>
              {dataQuality.warnings.length > 4 && (
                <button
                  type="button"
                  onClick={() => setShowAllWarnings((prev) => !prev)}
                  className="text-xs text-sky-400 hover:text-sky-300"
                >
                  {showAllWarnings ? "Show fewer" : "Show all"}
                </button>
              )}
            </div>
            <ul className="mt-2 space-y-1 text-xs text-slate-400">
              {(showAllWarnings ? dataQuality.warnings : dataQuality.warnings.slice(0, 4)).map(
                (warning, idx) => (
                  <li key={idx} className="rounded bg-slate-950/60 px-2.5 py-1.5">
                    {warning}
                  </li>
                ),
              )}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}
