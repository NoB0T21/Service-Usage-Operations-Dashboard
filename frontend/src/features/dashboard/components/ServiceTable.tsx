import { useMemo, useState } from "react";
import { ArrowUpDown } from "lucide-react";
import { env } from "../../../config/env";
import type { ServiceHealthStatus, ServiceSummaryRow } from "../types/dashboard.types";

interface ServiceTableProps {
  rows: ServiceSummaryRow[];
  selectedService: string;
  onSelectService: (service: string) => void;
}

type SortKey = "service" | "requests" | "errors" | "errorRatePct" | "weightedP95Ms" | "costUsd";

const STATUS_STYLE: Record<ServiceHealthStatus, string> = {
  healthy: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  warning: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  critical: "bg-rose-500/15 text-rose-300 border-rose-500/30",
};

export function ServiceTable({ rows, selectedService, onSelectService }: ServiceTableProps) {
  const [sortKey, setSortKey] = useState<SortKey>("requests");
  const [sortAsc, setSortAsc] = useState(false);

  const sortedRows = useMemo(() => {
    const copy = [...rows];
    copy.sort((a, b) => {
      if (sortKey === "service") {
        return sortAsc ? a.service.localeCompare(b.service) : b.service.localeCompare(a.service);
      }
      const av = a[sortKey] ?? -1;
      const bv = b[sortKey] ?? -1;
      return sortAsc ? av - bv : bv - av;
    });
    return copy;
  }, [rows, sortKey, sortAsc]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortAsc(key === "service");
    }
  }

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-100">Service Usage Breakdown</h2>
          <p className="text-xs text-slate-400">
            Click any service row to filter the dashboard; click column headers to sort.
          </p>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-800 text-xs uppercase tracking-wider text-slate-400">
              <th className="py-2.5 pr-3">
                <button
                  type="button"
                  onClick={() => toggleSort("service")}
                  className="inline-flex items-center gap-1 hover:text-slate-200"
                >
                  Service <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-3 py-2.5">Region</th>
              <th className="px-3 py-2.5 text-right">Days</th>
              <th className="px-3 py-2.5 text-right">
                <button
                  type="button"
                  onClick={() => toggleSort("requests")}
                  className="inline-flex items-center gap-1 hover:text-slate-200"
                >
                  Requests <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-3 py-2.5 text-right">
                <button
                  type="button"
                  onClick={() => toggleSort("errors")}
                  className="inline-flex items-center gap-1 hover:text-slate-200"
                >
                  Errors <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-3 py-2.5 text-right">
                <button
                  type="button"
                  onClick={() => toggleSort("errorRatePct")}
                  className="inline-flex items-center gap-1 hover:text-slate-200"
                >
                  Error Rate <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-3 py-2.5 text-right">
                <button
                  type="button"
                  onClick={() => toggleSort("weightedP95Ms")}
                  className="inline-flex items-center gap-1 hover:text-slate-200"
                >
                  Weighted P95 <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-3 py-2.5 text-right">Latest P95</th>
              <th className="px-3 py-2.5 text-right">
                <button
                  type="button"
                  onClick={() => toggleSort("costUsd")}
                  className="inline-flex items-center gap-1 hover:text-slate-200"
                >
                  Cost (USD) <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="pl-3 py-2.5 text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {sortedRows.map((row) => {
              const isSelected = selectedService === row.service;
              const hasGap = row.daysReported < row.expectedDays;
              return (
                <tr
                  key={row.service}
                  onClick={() => onSelectService(isSelected ? "all" : row.service)}
                  className={`cursor-pointer transition hover:bg-slate-800/60 ${
                    isSelected ? "bg-sky-950/30" : ""
                  }`}
                >
                  <td className="py-3 pr-3 font-mono text-xs font-semibold text-slate-100">
                    {row.service}
                  </td>
                  <td className="px-3 py-3 font-mono text-xs text-slate-400">{row.region}</td>
                  <td className="px-3 py-3 text-right text-xs">
                    <span className={hasGap ? "font-semibold text-amber-300" : "text-slate-300"}>
                      {row.daysReported}/{row.expectedDays}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-xs text-slate-200">
                    {row.requests.toLocaleString("en-US")}
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-xs text-slate-300">
                    {row.errors.toLocaleString("en-US")}
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-xs">
                    <span
                      className={
                        row.errorRatePct >= env.thresholds.tableErrorCriticalPct
                          ? "font-semibold text-rose-400"
                          : row.errorRatePct >= env.thresholds.errorWarningPct
                            ? "text-amber-300"
                            : "text-slate-200"
                      }
                    >
                      {row.errorRatePct.toFixed(2)}%
                    </span>
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-xs text-slate-200">
                    {row.weightedP95Ms !== null ? `${row.weightedP95Ms.toFixed(1)} ms` : "—"}
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-xs text-slate-400">
                    {row.latestP95Ms !== null ? `${row.latestP95Ms} ms` : "—"}
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-xs text-slate-200">
                    ${row.costUsd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td className="pl-3 py-3 text-right">
                    <span
                      className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize ${STATUS_STYLE[row.status]}`}
                    >
                      {row.status}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
