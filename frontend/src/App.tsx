import { useRef, useState } from "react";
import { Server } from "lucide-react";
import { DataQualityPanel } from "./features/dashboard/components/DataQualityPanel";
import { FilterBar } from "./features/dashboard/components/FilterBar";
import { HealthAlerts } from "./features/dashboard/components/HealthAlerts";
import { KpiCards } from "./features/dashboard/components/KpiCards";
import { ServiceTable } from "./features/dashboard/components/ServiceTable";
import { UsageTrendChart } from "./features/dashboard/components/UsageTrendChart";
import { useDashboardData } from "./features/dashboard/hooks/useDashboardData";

export function App() {
  const { meta, filters, data, loading, error, setService, setDateRange, resetFilters } =
    useDashboardData();
  const [qualityOpen, setQualityOpen] = useState(false);
  const qualityRef = useRef<HTMLDivElement | null>(null);

  function handleToggleQuality() {
    setQualityOpen((prev) => {
      const next = !prev;
      if (next) {
        setTimeout(() => qualityRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
      }
      return next;
    });
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:px-8">
        <header className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-500/30 bg-sky-500/10 text-sky-400">
              <Server className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-50">
                Service Usage Operations Dashboard
              </h1>
              <p className="text-xs text-slate-400">
                Request volume, error rates, p95 latency, cloud spend &amp; automated health signals
              </p>
            </div>
          </div>

          {data && (
            <div className="text-xs text-slate-400">
              Window:{" "}
              <span className="font-mono text-slate-200">
                {data.filters.from} → {data.filters.to}
              </span>
            </div>
          )}
        </header>

        <FilterBar
          meta={meta}
          filters={filters}
          dataQuality={data?.dataQuality}
          onServiceChange={setService}
          onDateChange={setDateRange}
          onReset={resetFilters}
          onToggleQuality={handleToggleQuality}
        />

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-4 text-sm text-rose-200">
            {error}
          </div>
        )}

        {loading && !data && (
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-8 text-center text-sm text-slate-400">
            Loading service usage metrics...
          </div>
        )}

        {data && (
          <>
            <KpiCards kpis={data.kpis} daysCount={data.dailySeries.length} />

            <HealthAlerts alerts={data.alerts} onSelectService={setService} />

            <UsageTrendChart series={data.dailySeries} selectedService={filters.service} />

            <ServiceTable
              rows={data.services}
              selectedService={filters.service}
              onSelectService={setService}
            />

            <div ref={qualityRef}>
              <DataQualityPanel
                dataQuality={data.dataQuality}
                isOpen={qualityOpen}
                onToggle={() => setQualityOpen((prev) => !prev)}
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default App;
