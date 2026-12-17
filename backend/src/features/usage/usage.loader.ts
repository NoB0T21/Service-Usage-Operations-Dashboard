import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type {
  CleanUsageRecord,
  DataQualitySummary,
  DatasetLoadResult,
  MissingServiceDay,
  QuarantinedRecord,
  RawUsageRecord,
} from "./usage.types.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const DEFAULT_DATASET_PATH = path.resolve(
  __dirname,
  "../../../data/service-usage.json",
);

export function normalizeServiceName(service: string): string {
  return service.trim().toLowerCase();
}

function buildRecordKey(date: string, service: string, region: string): string {
  return `${date.trim()}|${normalizeServiceName(service)}|${region.trim().toLowerCase()}`;
}

function isExactDuplicate(a: RawUsageRecord, b: RawUsageRecord): boolean {
  return (
    a.requests === b.requests &&
    a.errors === b.errors &&
    a.p95_ms === b.p95_ms &&
    a.cost_usd === b.cost_usd
  );
}

export function enumerateDateRange(minDate: string, maxDate: string): string[] {
  const dates: string[] = [];
  const start = new Date(`${minDate}T00:00:00.000Z`);
  const end = new Date(`${maxDate}T00:00:00.000Z`);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
    return dates;
  }

  const cursor = new Date(start);
  while (cursor <= end) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

export function detectMissingServiceDays(records: CleanUsageRecord[]): MissingServiceDay[] {
  if (records.length === 0) return [];

  const dates = records.map((r) => r.date).sort();
  const minDate = dates[0];
  const maxDate = dates[dates.length - 1];
  const allDates = enumerateDateRange(minDate, maxDate);
  const allServices = Array.from(new Set(records.map((r) => r.service))).sort();

  const present = new Set(records.map((r) => `${r.date}|${r.service}`));
  const missing: MissingServiceDay[] = [];

  for (const date of allDates) {
    for (const service of allServices) {
      if (!present.has(`${date}|${service}`)) {
        missing.push({ date, service });
      }
    }
  }

  return missing;
}

export function cleanUsageDataset(rawRecords: RawUsageRecord[]): DatasetLoadResult {
  const seenByKey = new Map<string, RawUsageRecord>();
  const cleaned: CleanUsageRecord[] = [];
  const quarantinedRecords: QuarantinedRecord[] = [];
  const warnings: string[] = [];

  let exactDuplicateCount = 0;
  let conflictingDuplicateCount = 0;
  let invalidCostCount = 0;
  let missingLatencyCount = 0;
  let normalizedServiceNameCount = 0;

  for (const raw of rawRecords) {
    const normalizedService = normalizeServiceName(raw.service);
    if (raw.service !== normalizedService) {
      normalizedServiceNameCount += 1;
    }

    const normalizedDate = raw.date.trim();
    const normalizedRegion = raw.region.trim().toLowerCase();
    const key = buildRecordKey(normalizedDate, normalizedService, normalizedRegion);

    const existing = seenByKey.get(key);
    if (existing) {
      if (isExactDuplicate(existing, raw)) {
        exactDuplicateCount += 1;
        warnings.push(
          `Removed exact duplicate for ${normalizedService} (${normalizedRegion}) on ${normalizedDate}.`,
        );
      } else {
        conflictingDuplicateCount += 1;
        const reason = `Conflicting duplicate for key ${key}; kept first record in source order (requests=${existing.requests}) and quarantined conflicting record (raw service="${raw.service}", requests=${raw.requests}).`;
        quarantinedRecords.push({ key, raw, reason });
        warnings.push(reason);
      }
      continue;
    }

    seenByKey.set(key, raw);

    const hasInvalidCost =
      typeof raw.cost_usd !== "number" || !Number.isFinite(raw.cost_usd) || raw.cost_usd < 0;
    if (hasInvalidCost) {
      invalidCostCount += 1;
      warnings.push(
        `Excluded invalid cost_usd (${raw.cost_usd}) for ${normalizedService} on ${normalizedDate}; retained other metrics.`,
      );
    }

    const p95 =
      raw.p95_ms === null || raw.p95_ms === undefined || !Number.isFinite(raw.p95_ms)
        ? null
        : raw.p95_ms;
    if (p95 === null) {
      missingLatencyCount += 1;
      warnings.push(
        `Treated null p95_ms as missing (not zero) for ${normalizedService} on ${normalizedDate}.`,
      );
    }

    cleaned.push({
      date: normalizedDate,
      service: normalizedService,
      region: normalizedRegion,
      requests: raw.requests,
      errors: raw.errors,
      p95_ms: p95,
      cost_usd: hasInvalidCost ? null : raw.cost_usd,
      hasInvalidCost,
    });
  }

  cleaned.sort((a, b) => a.date.localeCompare(b.date) || a.service.localeCompare(b.service));

  const missingServiceDays = detectMissingServiceDays(cleaned);
  for (const gap of missingServiceDays) {
    warnings.push(`Missing reporting day for ${gap.service} on ${gap.date}.`);
  }

  const dataQuality: DataQualitySummary = {
    rawRecordCount: rawRecords.length,
    cleanRecordCount: cleaned.length,
    exactDuplicateCount,
    conflictingDuplicateCount,
    quarantinedCount: quarantinedRecords.length,
    quarantinedRecords,
    invalidCostCount,
    missingLatencyCount,
    missingServiceDayCount: missingServiceDays.length,
    missingServiceDays,
    normalizedServiceNameCount,
    warnings,
  };

  return { records: cleaned, dataQuality };
}

export async function loadUsageDataset(
  filePath: string = DEFAULT_DATASET_PATH,
): Promise<DatasetLoadResult> {
  const contents = await readFile(filePath, "utf8");
  const parsed = JSON.parse(contents) as RawUsageRecord[];
  return cleanUsageDataset(parsed);
}
