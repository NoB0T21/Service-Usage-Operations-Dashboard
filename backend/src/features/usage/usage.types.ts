export interface RawUsageRecord {
  date: string;
  service: string;
  region: string;
  requests: number;
  errors: number;
  p95_ms: number | null;
  cost_usd: number;
}

export interface CleanUsageRecord {
  date: string;
  service: string;
  region: string;
  requests: number;
  errors: number;
  p95_ms: number | null;
  cost_usd: number | null;
  hasInvalidCost: boolean;
}

export interface QuarantinedRecord {
  key: string;
  raw: RawUsageRecord;
  reason: string;
}

export interface MissingServiceDay {
  date: string;
  service: string;
}

export interface DataQualitySummary {
  rawRecordCount: number;
  cleanRecordCount: number;
  exactDuplicateCount: number;
  conflictingDuplicateCount: number;
  quarantinedCount: number;
  quarantinedRecords: QuarantinedRecord[];
  invalidCostCount: number;
  missingLatencyCount: number;
  missingServiceDayCount: number;
  missingServiceDays: MissingServiceDay[];
  normalizedServiceNameCount: number;
  warnings: string[];
}

export interface DatasetLoadResult {
  records: CleanUsageRecord[];
  dataQuality: DataQualitySummary;
}

export interface KpiSummary {
  totalRequests: number;
  totalErrors: number;
  errorRatePct: number;
  weightedP95Ms: number | null;
  totalCostUsd: number;
}

export interface DailySeriesPoint {
  date: string;
  requests: number;
  errors: number;
  errorRatePct: number;
  weightedP95Ms: number | null;
  costUsd: number;
}

export type ServiceHealthStatus = "healthy" | "warning" | "critical";

export interface ServiceSummaryRow {
  service: string;
  region: string;
  daysReported: number;
  expectedDays: number;
  requests: number;
  errors: number;
  errorRatePct: number;
  weightedP95Ms: number | null;
  latestP95Ms: number | null;
  costUsd: number;
  status: ServiceHealthStatus;
}

export type AlertSeverity = "critical" | "warning" | "info";

export interface ServiceAlert {
  id: string;
  service: string;
  severity: AlertSeverity;
  category: "regression" | "baseline";
  problem: string;
  metrics: Record<string, string | number | null>;
  recommendedInvestigation: string;
}

export interface DashboardFilterMeta {
  services: string[];
  minDate: string;
  maxDate: string;
}

export interface DashboardResponse {
  filters: {
    service: string;
    from: string;
    to: string;
  };
  kpis: KpiSummary;
  dailySeries: DailySeriesPoint[];
  services: ServiceSummaryRow[];
  alerts: ServiceAlert[];
  dataQuality: DataQualitySummary;
}
