import { AlertOctagon, AlertTriangle, ArrowRight } from "lucide-react";
import type { ServiceAlert } from "../types/dashboard.types";

interface HealthAlertsProps {
  alerts: ServiceAlert[];
  onSelectService: (service: string) => void;
}

export function HealthAlerts({ alerts, onSelectService }: HealthAlertsProps) {
  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-100">
            Operational Health Alerts ({alerts.length})
          </h2>
          <p className="text-xs text-slate-400">
            Automatically distinguishes recent performance regressions from persistent baseline latency.
          </p>
        </div>
      </div>

      {alerts.length === 0 ? (
        <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3 text-xs text-emerald-300">
          All services in the current view are operating within healthy error and latency thresholds.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {alerts.map((alert) => {
            const isCritical = alert.severity === "critical";
            return (
              <div
                key={alert.id}
                className={`flex flex-col justify-between rounded-lg border p-4 ${
                  isCritical
                    ? "border-rose-500/40 bg-rose-950/20"
                    : "border-amber-500/40 bg-amber-950/20"
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {isCritical ? (
                        <AlertOctagon className="h-4 w-4 text-rose-400" />
                      ) : (
                        <AlertTriangle className="h-4 w-4 text-amber-400" />
                      )}
                      <span className="font-mono text-sm font-semibold text-slate-100">
                        {alert.service}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase ${
                          isCritical
                            ? "bg-rose-500/20 text-rose-300"
                            : "bg-amber-500/20 text-amber-300"
                        }`}
                      >
                        {alert.severity}
                      </span>
                      <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                        {alert.category === "regression" ? "Recent Regression" : "Baseline Latency"}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectService(alert.service)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-sky-400 hover:text-sky-300"
                    >
                      Inspect <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>

                  <p className="mt-2 text-xs leading-relaxed text-slate-200">{alert.problem}</p>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {Object.entries(alert.metrics).map(([key, val]) => (
                      <span
                        key={key}
                        className="rounded border border-slate-700/80 bg-slate-950/70 px-2 py-0.5 font-mono text-[11px] text-slate-300"
                      >
                        {key}: {val === null ? "—" : String(val)}
                      </span>
                    ))}
                  </div>
                </div>

                <p className="mt-3 border-t border-slate-800/80 pt-2 text-[11px] text-slate-400">
                  <span className="font-semibold text-slate-300">Recommended investigation:</span>{" "}
                  {alert.recommendedInvestigation}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
