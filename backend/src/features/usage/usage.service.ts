import { env } from "../../config/env.js";
import { enumerateDateRange, normalizeServiceName } from "./usage.loader.js";
import type {
  CleanUsageRecord,
  DailySeriesPoint,
  DashboardFilterMeta,
  DashboardResponse,
  DataQualitySummary,
  KpiSummary,
  ServiceAlert,
  ServiceHealthStatus,
  ServiceSummaryRow,
} from "./usage.types.js";

function round(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function computeWeightedErrorRatePct(requests: number, errors: number): number {
  if (requests <= 0) return 0;
  return round((errors / requests) * 100, 2);
}

export function computeWeightedP95Ms(
  records: ReadonlyArray<{ requests: number; p95_ms: number | null }>,
): number | null {
  let weightedSum = 0;
  let weightTotal = 0;

  for (const record of records) {
    if (record.p95_ms !== null && record.requests > 0) {
      weightedSum += record.p95_ms * record.requests;
      weightTotal += record.requests;
    }
  }

  if (weightTotal === 0) return null;
  return round(weightedSum / weightTotal, 1);
}

export function computeValidCostUsd(records: ReadonlyArray<{ cost_usd: number | null }>): number {
  let sum = 0;
  for (const record of records) {
    if (record.cost_usd !== null && record.cost_usd >= 0) {
      sum += record.cost_usd;
    }
  }
  return round(sum, 2);
}

export function getFilterMeta(records: CleanUsageRecord[]): DashboardFilterMeta {
  const services = Array.from(new Set(records.map((r) => r.service))).sort();
  if (records.length === 0) {
    return { services: [], minDate: "", maxDate: "" };
  }
  const sortedDates = records.map((r) => r.date).sort();
  return {
    services,
    minDate: sortedDates[0],
    maxDate: sortedDates[sortedDates.length - 1],
  };
}

export function filterRecords(
  records: CleanUsageRecord[],
  filters: { service?: string; from?: string; to?: string },
): CleanUsageRecord[] {
  const normalizedService =
    filters.service && filters.service !== "all"
      ? normalizeServiceName(filters.service)
      : "all";

  return records.filter((record) => {
    if (normalizedService !== "all" && record.service !== normalizedService) {
      return false;
    }
    if (filters.from && record.date < filters.from) {
      return false;
    }
    if (filters.to && record.date > filters.to) {
      return false;
    }
    return true;
  });
}

export function aggregateKpis(records: CleanUsageRecord[]): KpiSummary {
  const totalRequests = records.reduce((sum, r) => sum + r.requests, 0);
  const totalErrors = records.reduce((sum, r) => sum + r.errors, 0);

  return {
    totalRequests,
    totalErrors,
    errorRatePct: computeWeightedErrorRatePct(totalRequests, totalErrors),
    weightedP95Ms: computeWeightedP95Ms(records),
    totalCostUsd: computeValidCostUsd(records),
  };
}

export function aggregateDailySeries(records: CleanUsageRecord[]): DailySeriesPoint[] {
  const byDate = new Map<string, CleanUsageRecord[]>();
  for (const record of records) {
    const group = byDate.get(record.date);
    if (group) {
      group.push(record);
    } else {
      byDate.set(record.date, [record]);
    }
  }

  return Array.from(byDate.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, dayRecords]) => {
      const requests = dayRecords.reduce((sum, r) => sum + r.requests, 0);
      const errors = dayRecords.reduce((sum, r) => sum + r.errors, 0);
      return {
        date,
        requests,
        errors,
        errorRatePct: computeWeightedErrorRatePct(requests, errors),
        weightedP95Ms: computeWeightedP95Ms(dayRecords),
        costUsd: computeValidCostUsd(dayRecords),
      };
    });
}

function findDegradationStartDate(
  recentRecords: CleanUsageRecord[],
  historicalErrRate: number,
  historicalP95: number | null,
): string {
  for (const row of recentRecords) {
    const dayErrRate = computeWeightedErrorRatePct(row.requests, row.errors);
    const errRegressed = historicalErrRate > 0 && dayErrRate >= historicalErrRate * 1.5;
    const p95Regressed =
      row.p95_ms !== null &&
      historicalP95 !== null &&
      historicalP95 > 0 &&
      row.p95_ms >= historicalP95 * 1.35;

    if (errRegressed || p95Regressed) {
      return row.date;
    }
  }
  return recentRecords[0].date;
}

export function generateServiceAlerts(records: CleanUsageRecord[]): ServiceAlert[] {
  const byService = new Map<string, CleanUsageRecord[]>();
  for (const record of records) {
    const list = byService.get(record.service);
    if (list) {
      list.push(record);
    } else {
      byService.set(record.service, [record]);
    }
  }

  const alerts: ServiceAlert[] = [];

  for (const [service, serviceRecords] of Array.from(byService.entries()).sort(([a], [b]) =>
    a.localeCompare(b),
  )) {
    const sorted = [...serviceRecords].sort((a, b) => a.date.localeCompare(b.date));
    const count = sorted.length;
    if (count === 0) continue;

    const latest = sorted[count - 1];
    const latestErrRate = computeWeightedErrorRatePct(latest.requests, latest.errors);
    const overallP95 = computeWeightedP95Ms(sorted);
    const overallErrRate = computeWeightedErrorRatePct(
      sorted.reduce((s, r) => s + r.requests, 0),
      sorted.reduce((s, r) => s + r.errors, 0),
    );

    let hasRegressionAlert = false;

    if (count >= env.alerts.minDaysForRegression) {
      const recentCount = Math.max(env.alerts.recentMinDays, Math.floor(count / 3));
      const historical = sorted.slice(0, count - recentCount);
      const recent = sorted.slice(count - recentCount);

      const histRequests = historical.reduce((s, r) => s + r.requests, 0);
      const histErrors = historical.reduce((s, r) => s + r.errors, 0);
      const histErrRate = computeWeightedErrorRatePct(histRequests, histErrors);
      const histP95 = computeWeightedP95Ms(historical);

      const recentRequests = recent.reduce((s, r) => s + r.requests, 0);
      const recentErrors = recent.reduce((s, r) => s + r.errors, 0);
      const recentErrRate = computeWeightedErrorRatePct(recentRequests, recentErrors);
      const recentP95 = computeWeightedP95Ms(recent);

      const errWorsened =
        recentErrRate >= env.alerts.errorRateMinPct &&
        histErrRate > 0 &&
        recentErrRate / histErrRate >= env.alerts.errorRateMultiplier;
      const latencyWorsened =
        recentP95 !== null &&
        histP95 !== null &&
        histP95 > 0 &&
        recentP95 >= env.alerts.latencyMinMs &&
        recentP95 / histP95 >= env.alerts.latencyMultiplier;

      if (errWorsened || latencyWorsened) {
        hasRegressionAlert = true;
        const degradationStart = findDegradationStartDate(recent, histErrRate, histP95);
        const degradationEnd = sorted[count - 1].date;
        const errMultiplier = histErrRate > 0 ? round(recentErrRate / histErrRate, 1) : null;
        const latencyMultiplier =
          recentP95 !== null && histP95 !== null && histP95 > 0
            ? round(recentP95 / histP95, 1)
            : null;

        const severity =
          (errWorsened && latencyWorsened) ||
          latestErrRate >= env.alerts.criticalErrorRatePct ||
          (latest.p95_ms ?? 0) >= env.alerts.criticalLatencyMs
            ? "critical"
            : "warning";

        const causes: string[] = [];
        if (errWorsened) {
          causes.push(
            `error rate rose from ${histErrRate}% to ${recentErrRate}% (${errMultiplier}x, peaking at ${latestErrRate}%)`,
          );
        }
        if (latencyWorsened) {
          causes.push(
            `p95 latency increased from ${histP95} ms to ${recentP95} ms (${latencyMultiplier}x, latest ${latest.p95_ms ?? "—"} ms)`,
          );
        }

        alerts.push({
          id: `${service}-regression`,
          service,
          severity,
          category: "regression",
          problem: `Sustained recent degradation (${degradationStart} to ${degradationEnd}): ${causes.join(" and ")}.`,
          metrics: {
            degradationWindow: `${degradationStart} to ${degradationEnd}`,
            historicalErrorRatePct: histErrRate,
            recentErrorRatePct: recentErrRate,
            latestErrorRatePct: latestErrRate,
            historicalP95Ms: histP95,
            recentP95Ms: recentP95,
            latestP95Ms: latest.p95_ms,
          },
          recommendedInvestigation:
            "Inspect recent deployments, downstream index/query saturation, timeout saturation, and error logs starting around " +
            `${degradationStart}.`,
        });
      }
    }

    // Persistent baseline high latency (explicitly distinct from recent regressions)
    if (!hasRegressionAlert && overallP95 !== null && overallP95 >= env.alerts.baselineLatencyMs) {
      alerts.push({
        id: `${service}-baseline-latency`,
        service,
        severity: "warning",
        category: "baseline",
        problem: `Persistently high baseline latency across the period (weighted p95 ${overallP95} ms, error rate ${overallErrRate}%) without a recent spike or regression.`,
        metrics: {
          weightedP95Ms: overallP95,
          latestP95Ms: latest.p95_ms,
          errorRatePct: overallErrRate,
          daysObserved: count,
        },
        recommendedInvestigation:
          "Profile slow queries, batch report generation, or synchronous I/O; consider async job offloading or caching rather than rollback.",
      });
    }
  }

  const severityRank: Record<ServiceAlert["severity"], number> = {
    critical: 0,
    warning: 1,
    info: 2,
  };
  return alerts.sort((a, b) => severityRank[a.severity] - severityRank[b.severity]);
}

export function aggregateServicesTable(
  records: CleanUsageRecord[],
  alerts: ServiceAlert[],
  expectedDays: number,
): ServiceSummaryRow[] {
  const statusByService = new Map<string, ServiceHealthStatus>();
  for (const alert of alerts) {
    const current = statusByService.get(alert.service);
    if (alert.severity === "critical") {
      statusByService.set(alert.service, "critical");
    } else if (alert.severity === "warning" && current !== "critical") {
      statusByService.set(alert.service, "warning");
    }
  }

  const byService = new Map<string, CleanUsageRecord[]>();
  for (const record of records) {
    const list = byService.get(record.service);
    if (list) {
      list.push(record);
    } else {
      byService.set(record.service, [record]);
    }
  }

  return Array.from(byService.entries())
    .map(([service, rows]) => {
      const sorted = [...rows].sort((a, b) => a.date.localeCompare(b.date));
      const requests = sorted.reduce((s, r) => s + r.requests, 0);
      const errors = sorted.reduce((s, r) => s + r.errors, 0);
      const latestWithLatency = [...sorted].reverse().find((r) => r.p95_ms !== null);

      return {
        service,
        region: sorted[0].region,
        daysReported: sorted.length,
        expectedDays,
        requests,
        errors,
        errorRatePct: computeWeightedErrorRatePct(requests, errors),
        weightedP95Ms: computeWeightedP95Ms(sorted),
        latestP95Ms: latestWithLatency ? latestWithLatency.p95_ms : null,
        costUsd: computeValidCostUsd(sorted),
        status: statusByService.get(service) ?? "healthy",
      };
    })
    .sort((a, b) => b.requests - a.requests);
}

export function buildDashboardSummary(
  allRecords: CleanUsageRecord[],
  dataQuality: DataQualitySummary,
  query: { service?: string; from?: string; to?: string },
): DashboardResponse {
  const meta = getFilterMeta(allRecords);
  const service = query.service ? normalizeServiceName(query.service) : "all";
  const from = query.from || meta.minDate;
  const to = query.to || meta.maxDate;

  const filtered = filterRecords(allRecords, { service, from, to });
  const expectedDays = from && to ? enumerateDateRange(from, to).length : 0;

  const kpis = aggregateKpis(filtered);
  const dailySeries = aggregateDailySeries(filtered);
  const alerts = generateServiceAlerts(filtered);
  const services = aggregateServicesTable(filtered, alerts, expectedDays);

  return {
    filters: { service, from, to },
    kpis,
    dailySeries,
    services,
    alerts,
    dataQuality,
  };
}
