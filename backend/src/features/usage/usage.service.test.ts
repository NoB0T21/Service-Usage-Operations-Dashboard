import { describe, expect, it } from "vitest";
import { buildApp } from "../../app.js";
import { cleanUsageDataset, loadUsageDataset } from "./usage.loader.js";
import {
  aggregateDailySeries,
  aggregateKpis,
  buildDashboardSummary,
  computeWeightedErrorRatePct,
  computeWeightedP95Ms,
  generateServiceAlerts,
} from "./usage.service.js";
import type { RawUsageRecord } from "./usage.types.js";

describe("usage.loader - data cleaning and quality tracking", () => {
  it("normalizes service names using trim().toLowerCase()", () => {
    const raw: RawUsageRecord[] = [
      {
        date: "2026-10-01",
        service: "  Auth-API ",
        region: "ap-south-1",
        requests: 1000,
        errors: 5,
        p95_ms: 80,
        cost_usd: 10,
      },
    ];

    const result = cleanUsageDataset(raw);
    expect(result.records).toHaveLength(1);
    expect(result.records[0].service).toBe("auth-api");
    expect(result.dataQuality.normalizedServiceNameCount).toBe(1);
  });

  it("removes exact duplicates sharing date + normalized service + region", () => {
    const raw: RawUsageRecord[] = [
      {
        date: "2026-10-12",
        service: "payments-api",
        region: "ap-south-1",
        requests: 92895,
        errors: 280,
        p95_ms: 167,
        cost_usd: 92.04,
      },
      {
        date: "2026-10-12",
        service: "payments-api",
        region: "ap-south-1",
        requests: 92895,
        errors: 280,
        p95_ms: 167,
        cost_usd: 92.04,
      },
    ];

    const result = cleanUsageDataset(raw);
    expect(result.records).toHaveLength(1);
    expect(result.dataQuality.exactDuplicateCount).toBe(1);
    expect(result.dataQuality.quarantinedCount).toBe(0);
  });

  it("quarantines conflicting duplicates without reassigning identity and keeps first record", () => {
    const raw: RawUsageRecord[] = [
      {
        date: "2026-10-19",
        service: "payments-api",
        region: "ap-south-1",
        requests: 95398,
        errors: 445,
        p95_ms: 183,
        cost_usd: 96.98,
      },
      {
        date: "2026-10-19",
        service: "Payments-API",
        region: "ap-south-1",
        requests: 588035,
        errors: 737,
        p95_ms: 46,
        cost_usd: 147.03,
      },
    ];

    const result = cleanUsageDataset(raw);
    expect(result.records).toHaveLength(1);
    expect(result.records[0].requests).toBe(95398);
    expect(result.records[0].service).toBe("payments-api");
    expect(result.dataQuality.conflictingDuplicateCount).toBe(1);
    expect(result.dataQuality.quarantinedCount).toBe(1);
    expect(result.dataQuality.quarantinedRecords[0].raw.service).toBe("Payments-API");
    expect(result.dataQuality.quarantinedRecords[0].raw.requests).toBe(588035);
  });

  it("excludes negative cost values from cost aggregation without discarding other valid metrics", () => {
    const raw: RawUsageRecord[] = [
      {
        date: "2026-10-08",
        service: "search",
        region: "ap-southeast-1",
        requests: 100000,
        errors: 500,
        p95_ms: 250,
        cost_usd: 120.5,
      },
      {
        date: "2026-10-09",
        service: "search",
        region: "ap-southeast-1",
        requests: 200000,
        errors: 1000,
        p95_ms: 250,
        cost_usd: -130.28,
      },
    ];

    const cleaned = cleanUsageDataset(raw);
    expect(cleaned.dataQuality.invalidCostCount).toBe(1);
    expect(cleaned.records).toHaveLength(2);
    expect(cleaned.records[1].cost_usd).toBeNull();
    expect(cleaned.records[1].hasInvalidCost).toBe(true);

    const kpis = aggregateKpis(cleaned.records);
    expect(kpis.totalRequests).toBe(300000);
    expect(kpis.totalErrors).toBe(1500);
    expect(kpis.totalCostUsd).toBe(120.5);
  });

  it("treats null p95_ms as missing rather than zero", () => {
    const raw: RawUsageRecord[] = [
      {
        date: "2026-10-01",
        service: "auth-api",
        region: "ap-south-1",
        requests: 1000,
        errors: 10,
        p95_ms: 100,
        cost_usd: 10,
      },
      {
        date: "2026-10-02",
        service: "auth-api",
        region: "ap-south-1",
        requests: 1000,
        errors: 10,
        p95_ms: null,
        cost_usd: 10,
      },
    ];

    const cleaned = cleanUsageDataset(raw);
    expect(cleaned.dataQuality.missingLatencyCount).toBe(1);
    expect(cleaned.records[1].p95_ms).toBeNull();

    // If null were coerced to 0, weighted p95 would be 50 instead of 100
    expect(computeWeightedP95Ms(cleaned.records)).toBe(100);
  });

  it("detects missing service-day combinations without inserting synthetic records", () => {
    const raw: RawUsageRecord[] = [
      {
        date: "2026-10-01",
        service: "auth-api",
        region: "ap-south-1",
        requests: 1000,
        errors: 1,
        p95_ms: 80,
        cost_usd: 10,
      },
      {
        date: "2026-10-01",
        service: "web-gateway",
        region: "ap-south-1",
        requests: 2000,
        errors: 2,
        p95_ms: 40,
        cost_usd: 20,
      },
      {
        date: "2026-10-02",
        service: "auth-api",
        region: "ap-south-1",
        requests: 1000,
        errors: 1,
        p95_ms: 80,
        cost_usd: 10,
      },
    ];

    const cleaned = cleanUsageDataset(raw);
    expect(cleaned.records).toHaveLength(3);
    expect(cleaned.dataQuality.missingServiceDayCount).toBe(1);
    expect(cleaned.dataQuality.missingServiceDays).toEqual([
      { date: "2026-10-02", service: "web-gateway" },
    ]);
  });

  it("sorts out-of-order records chronologically by date ascending", () => {
    const raw: RawUsageRecord[] = [
      {
        date: "2026-10-26",
        service: "ledger",
        region: "ap-south-1",
        requests: 70000,
        errors: 100,
        p95_ms: 160,
        cost_usd: 60,
      },
      {
        date: "2026-10-25",
        service: "ledger",
        region: "ap-south-1",
        requests: 40000,
        errors: 90,
        p95_ms: 140,
        cost_usd: 40,
      },
    ];

    const cleaned = cleanUsageDataset(raw);
    expect(cleaned.records.map((r) => r.date)).toEqual(["2026-10-25", "2026-10-26"]);

    const series = aggregateDailySeries(cleaned.records);
    expect(series.map((p) => p.date)).toEqual(["2026-10-25", "2026-10-26"]);
  });
});

describe("usage.service - metrics and operational alerts", () => {
  it("computes request-weighted error rate rather than unweighted mean of daily percentages", () => {
    // Day 1: 99,000 requests, 99 errors (0.1%)
    // Day 2: 1,000 requests, 100 errors (10.0%)
    // Weighted error rate = 199 / 100,000 = 0.20% (vs unweighted mean 5.05%)
    const totalRequests = 99000 + 1000;
    const totalErrors = 99 + 100;
    expect(computeWeightedErrorRatePct(totalRequests, totalErrors)).toBe(0.2);
  });

  it("generates regression alerts for worsening error/latency and distinguishes persistent baseline latency", () => {
    const records = [
      // search: 6 baseline days + 3 degraded days
      ...["2026-10-01", "2026-10-02", "2026-10-03", "2026-10-04", "2026-10-05", "2026-10-06"].map(
        (date) => ({
          date,
          service: "search",
          region: "ap-southeast-1",
          requests: 250000,
          errors: 1250,
          p95_ms: 240,
          cost_usd: 120,
          hasInvalidCost: false,
        }),
      ),
      ...["2026-10-07", "2026-10-08", "2026-10-09"].map((date, idx) => ({
        date,
        service: "search",
        region: "ap-southeast-1",
        requests: 250000,
        errors: 6000 + idx * 1500,
        p95_ms: 800 + idx * 250,
        cost_usd: 125,
        hasInvalidCost: false,
      })),
      // reports: persistently high baseline latency (~950 ms) with no regression
      ...[
        "2026-10-01",
        "2026-10-02",
        "2026-10-03",
        "2026-10-04",
        "2026-10-05",
        "2026-10-06",
        "2026-10-07",
        "2026-10-08",
        "2026-10-09",
      ].map((date) => ({
        date,
        service: "reports",
        region: "eu-west-1",
        requests: 11000,
        errors: 90,
        p95_ms: 950,
        cost_usd: 50,
        hasInvalidCost: false,
      })),
    ];

    const alerts = generateServiceAlerts(records);
    const searchAlert = alerts.find((a) => a.service === "search");
    const reportsAlert = alerts.find((a) => a.service === "reports");

    expect(searchAlert).toBeDefined();
    expect(searchAlert?.category).toBe("regression");
    expect(searchAlert?.severity).toBe("critical");

    expect(reportsAlert).toBeDefined();
    expect(reportsAlert?.category).toBe("baseline");
    expect(reportsAlert?.severity).toBe("warning");
  });

  it("produces expected dataQuality summary and alerts on the real service-usage.json dataset", async () => {
    const dataset = await loadUsageDataset();
    expect(dataset.dataQuality.rawRecordCount).toBe(241);
    expect(dataset.dataQuality.cleanRecordCount).toBe(239);
    expect(dataset.dataQuality.exactDuplicateCount).toBe(1);
    expect(dataset.dataQuality.conflictingDuplicateCount).toBe(1);
    expect(dataset.dataQuality.quarantinedCount).toBe(1);
    expect(dataset.dataQuality.invalidCostCount).toBe(1);
    expect(dataset.dataQuality.missingLatencyCount).toBe(2);
    expect(dataset.dataQuality.missingServiceDayCount).toBe(1);
    expect(dataset.dataQuality.missingServiceDays).toEqual([
      { date: "2026-10-19", service: "web-gateway" },
    ]);

    const summary = buildDashboardSummary(dataset.records, dataset.dataQuality, {});
    const searchAlert = summary.alerts.find((a) => a.service === "search");
    const reportsAlert = summary.alerts.find((a) => a.service === "reports");

    expect(searchAlert).toBeDefined();
    expect(searchAlert?.category).toBe("regression");
    expect(searchAlert?.severity).toBe("critical");
    expect(searchAlert?.metrics.degradationWindow).toBe("2026-10-21 to 2026-10-30");

    expect(reportsAlert).toBeDefined();
    expect(reportsAlert?.category).toBe("baseline");
    expect(reportsAlert?.severity).toBe("warning");
  });

  it("enforces configured FRONTEND_URL origin in CORS policy", async () => {
    const dataset = await loadUsageDataset();
    const app = await buildApp(dataset, { corsOrigins: ["http://localhost:5173"] });

    const allowedRes = await app.inject({
      method: "GET",
      url: "/api/health",
      headers: { origin: "http://localhost:5173" },
    });
    expect(allowedRes.statusCode).toBe(200);
    expect(allowedRes.headers["access-control-allow-origin"]).toBe("http://localhost:5173");

    const blockedRes = await app.inject({
      method: "GET",
      url: "/api/health",
      headers: { origin: "http://unauthorized.example" },
    });
    expect(blockedRes.headers["access-control-allow-origin"]).toBeUndefined();

    await app.close();
  });
});
