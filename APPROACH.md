# Approach, Architecture & Implementation Reference

This document explains the architectural choices, tech stack, data-quality handling, operational alert logic, and a line-by-line function reference across the **Service Usage Operations Dashboard**.

---

## 1. Why This Approach

1. **Separate `backend/` and `frontend/` with feature-based modules**
   - Keeping the API server (`backend/`) and SPA (`frontend/`) decoupled prevents build/tooling conflicts, mirrors real production boundaries, and lets each side stay cleanly typed (`tsconfig.json`) and independently testable.
   - Inside each app, code is organized by domain feature (`backend/src/features/usage/` and `frontend/src/features/dashboard/`) rather than flat technical buckets (`controllers/`, `components/`). As features grow, related types, loaders, services, routes, hooks, and components stay co-located.

2. **In-memory JSON cleaning & aggregation (no database)**
   - The dataset ([service-usage.json](file:///c:/Users/ADMIN/Documents/Downloads/Interview/TASK/Service%20Usage%20Operations%20Dashboard/backend/data/service-usage.json)) is 241 records (~31 KB). Introducing Postgres, SQLite, or an ORM would add setup friction and unnecessary infrastructure for a 60-minute take-home.
   - Loading, cleaning, and indexing once at server startup in [server.ts](file:///c:/Users/ADMIN/Documents/Downloads/Interview/TASK/Service%20Usage%20Operations%20Dashboard/backend/src/server.ts#L7-L15) keeps API responses sub-millisecond and deterministic.

3. **Server-side cleaning, metric aggregation, and alerting**
   - Moving data cleaning, weighted KPI math, and alert detection into pure TypeScript functions on the backend ([usage.loader.ts](file:///c:/Users/ADMIN/Documents/Downloads/Interview/TASK/Service%20Usage%20Operations%20Dashboard/backend/src/features/usage/usage.loader.ts), [usage.service.ts](file:///c:/Users/ADMIN/Documents/Downloads/Interview/TASK/Service%20Usage%20Operations%20Dashboard/backend/src/features/usage/usage.service.ts)) ensures a single source of truth and makes every calculation directly unit-testable with Vitest without DOM/browser mocks.
   - The React frontend stays thin and focused on interactive filtering, visualization, and surfacing operational/data-quality insights.

4. **Request-weighted KPIs instead of unweighted daily averages**
   - Weekend request volume drops ~40–45% across services, and service volumes vary widely (`web-gateway` ~600k/day vs `reports` ~11k/day).
   - Weighting both **Error Rate (%)** (`sum(errors) / sum(requests)`) and **P95 Latency (ms)** (`sum(p95_ms * requests) / sum(requests)` over non-null rows) prevents low-volume days or services from skewing operational health.

5. **Conservative quarantine instead of heuristic reassignment**
   - In `service-usage.json`, `2026-10-19` contains both `payments-api` (line 148, `95,398` requests) and `Payments-API` (line 153, `588,035` requests, `46 ms`), while `web-gateway` is missing on `2026-10-19`.
   - Silently reassigning `Payments-API` to `web-gateway` based on traffic/latency patterns would be unsafe in an operations pipeline. Instead, we normalize casing, keep the first valid record in source order, quarantine the conflicting duplicate, and expose both the quarantined row and the missing service-day in `dataQuality`.

6. **Dynamic trailing-window comparison for health alerts**
   - Rather than hardcoding dates (like `"2026-10-21"`), `generateServiceAlerts` compares the trailing third of each service's sorted records (`Math.max(3, Math.floor(count / 3))`) against its earlier historical window, and distinguishes **recent regressions** (`search`) from **persistent baseline high latency** (`reports`).

---

## 2. Tech Stack

| Layer | Technology | Version / Package | Role |
| --- | --- | --- | --- |
| Workspace Runner | Concurrently | `concurrently ^9.1.2` | Runs backend + frontend with one command (`npm run dev`) |
| Backend Runtime & HTTP | Node.js + Fastify | `fastify ^5.2.1`, `@fastify/cors ^10.0.1` | Lightweight, fast, typed REST API |
| Backend Language & Dev | TypeScript + tsx | `typescript ^5.7.2`, `tsx ^4.19.2` | Strict typing + fast watch mode |
| Testing | Vitest | `vitest ^3.0.5` | Unit & dataset integration tests |
| Frontend UI | React + TypeScript + Vite | `react ^19.0.0`, `vite ^6.1.0` | Fast HMR, dev proxy `/api -> :3001`, production bundling |
| Styling & Icons | Tailwind CSS v4 + Lucide | `tailwindcss ^4.0.6`, `@tailwindcss/vite ^4.0.6`, `lucide-react ^0.475.0` | Responsive dark-mode operations UI |
| Charts | Recharts | `recharts ^2.15.1` | Responsive daily area charts with metric switching |

---

## 3. Architecture & Data Flow

```text
+-----------------------------------+
|  backend/data/service-usage.json  |  (241 raw records, 2026-10-01..2026-10-30)
+-----------------+-----------------+
                  | read once on startup (usage.loader.ts)
                  v
+-----------------------------------+
|  cleanUsageDataset()              |  Normalize -> Dedupe/Quarantine -> Null/Cost rules -> Sort -> Gap detection
+-----------------+-----------------+
                  | in-memory DatasetLoadResult { records (239), dataQuality }
                  v
+-----------------------------------+
|  Fastify API (:3001)              |
|  - GET /api/health                |
|  - GET /api/services              |  -> services[], minDate, maxDate
|  - GET /api/dashboard             |  -> filterRecords() -> KPIs, dailySeries, services[], alerts[], dataQuality
+-----------------+-----------------+
                  ^ HTTP JSON (proxied via Vite /api in dev)
                  |
+-----------------+-----------------+
|  React Dashboard (:5173)          |
|  useDashboardData() hook          |
|  ├─ FilterBar                     |  Service dropdown, date inputs, reset, data-quality badge
|  ├─ KpiCards                      |  Total Requests, Weighted Error Rate, Weighted P95 + Cost
|  ├─ HealthAlerts                  |  Regression vs Baseline alerts + one-click service inspect
|  ├─ UsageTrendChart               |  Recharts daily trend (Requests / Error % / P95 / Spend)
|  ├─ ServiceTable                  |  Sortable breakdown + daysReported/expectedDays + status
|  └─ DataQualityPanel              |  Counters, missing service-days, quarantined rows, warnings
+-----------------------------------+
```

### Folder Structure

```text
Service Usage Operations Dashboard/
├── package.json
├── README.md
├── APPROACH.md
├── backend/
│   ├── package.json
│   ├── tsconfig.json
│   ├── vitest.config.ts
│   ├── data/
│   │   └── service-usage.json
│   └── src/
│       ├── app.ts
│       ├── server.ts
│       └── features/usage/
│           ├── usage.types.ts
│           ├── usage.loader.ts
│           ├── usage.service.ts
│           ├── usage.routes.ts
│           └── usage.service.test.ts
└── frontend/
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts
    ├── index.html
    └── src/
        ├── main.tsx
        ├── App.tsx
        ├── index.css
        └── features/dashboard/
            ├── types/dashboard.types.ts
            ├── api/usageApi.ts
            ├── hooks/useDashboardData.ts
            └── components/
                ├── FilterBar.tsx
                ├── KpiCards.tsx
                ├── HealthAlerts.tsx
                ├── UsageTrendChart.tsx
                ├── ServiceTable.tsx
                └── DataQualityPanel.tsx
```

---

## 4. Data-Quality Problems Identified & How Each Is Handled

| Issue | Exact Location in `backend/data/service-usage.json` | Impact if Unhandled | How Implemented & Verified |
| --- | --- | --- | --- |
| **Exact duplicate record** | Lines 91–92 (`2026-10-12`, `payments-api`, `ap-south-1`, `requests: 92895`, `cost_usd: 92.04`) | Double-counts requests, errors, and cost for `payments-api` on Oct 12 | `isExactDuplicate` (`usage.loader.ts#L29-L36`) + check in `cleanUsageDataset` (`usage.loader.ts#L100-L106`) keeps 1 copy and increments `exactDuplicateCount` (`1`) |
| **Case inconsistency + conflicting duplicate** | Line 148 (`"payments-api"`, `requests: 95398`, `p95_ms: 183`) vs Line 153 (`"Payments-API"`, `requests: 588035`, `p95_ms: 46`, `cost_usd: 147.03`) on `2026-10-19` | Splits `payments-api` into two services or inflates its traffic 6x and lowers latency if summed | `normalizeServiceName` (`usage.loader.ts#L21-L23`) normalizes casing; `cleanUsageDataset` (`usage.loader.ts#L107-L113`) keeps first source-order row (`95398`) and quarantines line 153 without guessing identity (`conflictingDuplicateCount: 1`, `quarantinedCount: 1`) |
| **Missing service-day combination** | `web-gateway` absent on `2026-10-19` (only 29 days vs 30 for all other services) | Silently hides reporting gap or distorts daily averages if assumed 30 days | `detectMissingServiceDays` (`usage.loader.ts#L55-L76`) enumerates UTC dates (`enumerateDateRange`, lines 38–53) across all services, flags `{ date: "2026-10-19", service: "web-gateway" }` without creating synthetic rows |
| **Negative cost value** | Line 68 (`2026-10-09`, `search`, `cost_usd: -130.28`) | Cancels out ~$130 of real cloud spend for Oct 9 | `cleanUsageDataset` (`usage.loader.ts#L118-L125, L145-L146`) sets `cost_usd: null` and `hasInvalidCost: true` while keeping valid `requests`, `errors`, `p95_ms`; `computeValidCostUsd` (`usage.service.ts#L41-L49`) skips null/negative costs |
| **Null `p95_ms` latency** | Line 39 (`2026-10-05`, `media-resize`, `p95_ms: null`) and Line 115 (`2026-10-15`, `auth-api`, `p95_ms: null`) | Coercing `null` to `0` artificially drags down P95 averages | `cleanUsageDataset` (`usage.loader.ts#L127-L136`) preserves `null` and increments `missingLatencyCount` (`2`); `computeWeightedP95Ms` (`usage.service.ts#L24-L39`) excludes `p95_ms === null` from numerator and weight denominator |
| **Out-of-order chronological record** | Line 205 (`2026-10-25`, `ledger`) appears after `2026-10-26` rows (lines 202–204) | Breaks time-series charts and recent-vs-historical alert slicing | `cleanUsageDataset` (`usage.loader.ts#L150`) sorts cleaned rows by `date` ascending; `aggregateDailySeries` (`usage.service.ts#L112`) and `generateServiceAlerts` (`usage.service.ts#L164`) also enforce date sorting |
| **Late-month `search` degradation** | Lines 165–237 (`2026-10-21` to `2026-10-30`, error rate climbs to `3.59%`, `p95_ms` climbs to `1389`) | Undetected outage if only 30-day averages are inspected | `generateServiceAlerts` (`usage.service.ts#L178-L245`) + `findDegradationStartDate` (`usage.service.ts#L127-L146`) detect `search` `critical` regression (`2026-10-21 to 2026-10-30`) |
| **Persistent baseline latency (`reports`)** | Lines 6–239 (`reports`, `p95_ms` `810–1032 ms` throughout all 30 days) | False-positive regression alert if only static threshold is used without baseline check | `generateServiceAlerts` (`usage.service.ts#L248-L264`) emits `warning` with `category: "baseline"` only when `!hasRegressionAlert && overallP95 >= 750` |

---

## 5. Exact File & Line-by-Line Function Reference

### A. Backend

#### [backend/src/server.ts](file:///c:/Users/ADMIN/Documents/Downloads/Interview/TASK/Service%20Usage%20Operations%20Dashboard/backend/src/server.ts)
- `L4–L5`: Reads `PORT` (default `3001`) and `HOST` (default `0.0.0.0`).
- `L7–L15` (`start`): Loads and cleans the JSON dataset via `loadUsageDataset()`, creates the Fastify instance via `buildApp(dataset)`, listens on `PORT`, and logs clean/raw record counts.
- `L17–L20`: Catches startup errors and exits with code `1`.

#### [backend/src/app.ts](file:///c:/Users/ADMIN/Documents/Downloads/Interview/TASK/Service%20Usage%20Operations%20Dashboard/backend/src/app.ts)
- `L6–L11` (`buildApp`): Instantiates Fastify (`logger: false`), registers `@fastify/cors` (`origin: true`), and registers usage routes via `registerUsageRoutes(app, dataset)`.

#### [backend/src/features/usage/usage.types.ts](file:///c:/Users/ADMIN/Documents/Downloads/Interview/TASK/Service%20Usage%20Operations%20Dashboard/backend/src/features/usage/usage.types.ts)
- `L1–L9` (`RawUsageRecord`): Shape of raw entries in `service-usage.json`.
- `L11–L20` (`CleanUsageRecord`): Normalized record where `cost_usd` becomes `number | null` with `hasInvalidCost`.
- `L22–L31` (`QuarantinedRecord`, `MissingServiceDay`): Quarantine and gap metadata shapes.
- `L33–L51` (`DataQualitySummary`, `DatasetLoadResult`): Complete audit counts, missing days, quarantined records, and warnings.
- `L53–L115` (`KpiSummary`, `DailySeriesPoint`, `ServiceHealthStatus`, `ServiceSummaryRow`, `AlertSeverity`, `ServiceAlert`, `DashboardFilterMeta`, `DashboardResponse`): API response contracts.

#### [backend/src/features/usage/usage.loader.ts](file:///c:/Users/ADMIN/Documents/Downloads/Interview/TASK/Service%20Usage%20Operations%20Dashboard/backend/src/features/usage/usage.loader.ts)
- `L16–L19` (`DEFAULT_DATASET_PATH`): Resolves `backend/data/service-usage.json` relative to `__dirname`.
- `L21–L23` (`normalizeServiceName`): Normalizes service names with `service.trim().toLowerCase()`.
- `L25–L27` (`buildRecordKey`): Creates canonical deduplication key `${date}|${normalizedService}|${region}`.
- `L29–L36` (`isExactDuplicate`): Checks equality of `requests`, `errors`, `p95_ms`, and `cost_usd`.
- `L38–L53` (`enumerateDateRange`): Generates UTC `YYYY-MM-DD` strings inclusively from `minDate` to `maxDate`.
- `L55–L76` (`detectMissingServiceDays`): Cross-checks every `(date, service)` pair across the reporting span and returns missing combinations without inserting synthetic records.
- `L78–L173` (`cleanUsageDataset`): Pure cleaning pipeline—normalizes names, removes exact duplicates, quarantines conflicting duplicates (keeping first in source order), nulls out negative/invalid `cost_usd` while retaining valid metrics, preserves `null` `p95_ms`, sorts chronologically (`date`, then `service`), detects missing service-days, and builds `DataQualitySummary`.
- `L175–L181` (`loadUsageDataset`): Reads JSON from disk and passes it to `cleanUsageDataset`.

#### [backend/src/features/usage/usage.service.ts](file:///c:/Users/ADMIN/Documents/Downloads/Interview/TASK/Service%20Usage%20Operations%20Dashboard/backend/src/features/usage/usage.service.ts)
- `L14–L17` (`round`): Decimal rounding helper.
- `L19–L22` (`computeWeightedErrorRatePct`): Computes `(errors / requests) * 100` rounded to 2 decimals (`0` if `requests <= 0`).
- `L24–L39` (`computeWeightedP95Ms`): Computes request-weighted average P95 latency excluding `p95_ms === null` (`null` if no valid samples).
- `L41–L49` (`computeValidCostUsd`): Sums non-null, non-negative `cost_usd` values rounded to 2 decimals.
- `L51–L62` (`getFilterMeta`): Extracts sorted unique services plus `minDate` and `maxDate`.
- `L64–L85` (`filterRecords`): Filters cleaned records by normalized `service` (or `"all"`), `from`, and `to` bounds.
- `L87–L98` (`aggregateKpis`): Produces `KpiSummary` (`totalRequests`, `totalErrors`, `errorRatePct`, `weightedP95Ms`, `totalCostUsd`).
- `L100–L125` (`aggregateDailySeries`): Groups filtered rows by `date`, sorts ascending, and computes daily KPIs.
- `L127–L146` (`findDegradationStartDate`): Scans the recent slice to find the first date where daily error rate `>= 1.5x` historical or `p95_ms >= 1.35x` historical.
- `L148–L273` (`generateServiceAlerts`):
  - `L178–L245`: Splits services with `>= 6` days into historical vs trailing `Math.max(3, Math.floor(count / 3))` days; flags regression alerts when recent error rate `>= 1.5%` and `>= 2x` baseline, or recent P95 `>= 500 ms` and `>= 2x` baseline; assigns `"critical"` if both regress or latest error rate `>= 2%` or latest P95 `>= 1000 ms`.
  - `L248–L264`: Flags `"warning"` (`category: "baseline"`) when `!hasRegressionAlert && overallP95 >= 750`.
  - `L267–L272`: Sorts alerts by severity (`critical`, `warning`, `info`).
- `L275–L322` (`aggregateServicesTable`): Builds per-service rows with `daysReported`, `expectedDays`, weighted metrics, `latestP95Ms`, `costUsd`, and derived `status` (`healthy | warning | critical`), sorted by `requests` descending.
- `L324–L350` (`buildDashboardSummary`): Orchestrates filter resolution, `filterRecords`, `aggregateKpis`, `aggregateDailySeries`, `generateServiceAlerts`, and `aggregateServicesTable`, attaching `dataQuality`.

#### [backend/src/features/usage/usage.routes.ts](file:///c:/Users/ADMIN/Documents/Downloads/Interview/TASK/Service%20Usage%20Operations%20Dashboard/backend/src/features/usage/usage.routes.ts)
- `L13–L37` (`registerUsageRoutes`):
  - `L14–L16`: `GET /api/health` → `{ status: "ok" }`.
  - `L18–L20`: `GET /api/services` → `getFilterMeta(dataset.records)`.
  - `L22–L36`: `GET /api/dashboard` → validates `YYYY-MM-DD` format (`ISO_DATE_RE` at `L11`) and `from <= to` (returns HTTP `400` on invalid input), then returns `buildDashboardSummary(...)`.

#### [backend/src/features/usage/usage.service.test.ts](file:///c:/Users/ADMIN/Documents/Downloads/Interview/TASK/Service%20Usage%20Operations%20Dashboard/backend/src/features/usage/usage.service.test.ts)
- `L14–L31`: Normalizes service names with `trim().toLowerCase()`.
- `L33–L59`: Removes exact duplicates on `date + normalized service + region`.
- `L61–L91`: Quarantines conflicting duplicates without reassigning identity and keeps first record.
- `L93–L125`: Excludes negative cost values without discarding valid requests/errors.
- `L127–L155`: Treats `null` `p95_ms` as missing rather than zero.
- `L157–L194`: Detects missing service-day combinations without synthetic records.
- `L196–L223`: Sorts out-of-order rows chronologically.
- `L227–L234`: Verifies request-weighted error rate calculation.
- `L236–L295`: Verifies regression alerts vs persistent baseline latency alerts.
- `L297–L323`: Integration test against `service-usage.json` verifying exact audit counts, missing day (`web-gateway` on `2026-10-19`), `search` degradation window (`2026-10-21 to 2026-10-30`), and `reports` baseline warning.

---

### B. Frontend

#### [frontend/src/main.tsx](file:///c:/Users/ADMIN/Documents/Downloads/Interview/TASK/Service%20Usage%20Operations%20Dashboard/frontend/src/main.tsx)
- `L6–L10`: Mounts `<App />` inside `<StrictMode>` onto `#root`.

#### [frontend/src/App.tsx](file:///c:/Users/ADMIN/Documents/Downloads/Interview/TASK/Service%20Usage%20Operations%20Dashboard/frontend/src/App.tsx)
- `L11–L103` (`App`): Top-level layout connecting `useDashboardData()` to `FilterBar`, error/loading states, `KpiCards`, `HealthAlerts`, `UsageTrendChart`, `ServiceTable`, and `DataQualityPanel`.
- `L17–L25` (`handleToggleQuality`): Opens/closes `DataQualityPanel` and smoothly scrolls it into view when opened from `FilterBar`.

#### [frontend/src/features/dashboard/api/usageApi.ts](file:///c:/Users/ADMIN/Documents/Downloads/Interview/TASK/Service%20Usage%20Operations%20Dashboard/frontend/src/features/dashboard/api/usageApi.ts)
- `L3–L9` (`fetchFilterMeta`): Calls `GET /api/services` with optional `AbortSignal`.
- `L11–L26` (`fetchDashboardSummary`): Calls `GET /api/dashboard?service=...&from=...&to=...` and extracts structured error messages on non-2xx responses.

#### [frontend/src/features/dashboard/hooks/useDashboardData.ts](file:///c:/Users/ADMIN/Documents/Downloads/Interview/TASK/Service%20Usage%20Operations%20Dashboard/frontend/src/features/dashboard/hooks/useDashboardData.ts)
- `L11–L92` (`useDashboardData`):
  - `L22–L41`: Fetches initial metadata (`/api/services`) and initializes `from`/`to` bounds.
  - `L43–L63`: Re-fetches `/api/dashboard` whenever `filters` changes, aborting stale in-flight requests.
  - `L65–L80` (`setService`, `setDateRange`, `resetFilters`): Memoized filter state updaters.

#### [frontend/src/features/dashboard/components/FilterBar.tsx](file:///c:/Users/ADMIN/Documents/Downloads/Interview/TASK/Service%20Usage%20Operations%20Dashboard/frontend/src/features/dashboard/components/FilterBar.tsx)
- `L15–L106` (`FilterBar`): Renders service `<select>`, bounded `from`/`to` `<input type="date">` controls, conditional `Reset` button (`L79-L88`), and a clickable data-quality findings pill (`L91-L103`).

#### [frontend/src/features/dashboard/components/KpiCards.tsx](file:///c:/Users/ADMIN/Documents/Downloads/Interview/TASK/Service%20Usage%20Operations%20Dashboard/frontend/src/features/dashboard/components/KpiCards.tsx)
- `L9–L14` (`formatCompactNumber`): Formats large request counts concisely (e.g. `44.23M`).
- `L16–L22` (`formatCurrency`): Formats USD spend.
- `L24–L90` (`KpiCards`): Renders 3 KPI cards: **Total Requests**, **Weighted Error Rate** (with total errors), and **Weighted P95 Latency** (with valid cloud spend), dynamically color-coded by threshold.

#### [frontend/src/features/dashboard/components/UsageTrendChart.tsx](file:///c:/Users/ADMIN/Documents/Downloads/Interview/TASK/Service%20Usage%20Operations%20Dashboard/frontend/src/features/dashboard/components/UsageTrendChart.tsx)
- `L20–L49` (`METRIC_CONFIG`): Configures label, stroke/fill color, and axis/tooltip formatter for `requests`, `errorRatePct`, `weightedP95Ms`, and `costUsd`.
- `L51–L141` (`UsageTrendChart`): Interactive Recharts `AreaChart` inside `ResponsiveContainer` with metric switcher buttons (`L70-L85`) and `connectNulls={false}` (`L133`) so missing latency days are never plotted as zero.

#### [frontend/src/features/dashboard/components/HealthAlerts.tsx](file:///c:/Users/ADMIN/Documents/Downloads/Interview/TASK/Service%20Usage%20Operations%20Dashboard/frontend/src/features/dashboard/components/HealthAlerts.tsx)
- `L9–L99` (`HealthAlerts`): Renders automated operational alerts with severity badge, category pill (`Recent Regression` vs `Baseline Latency`), problem summary, supporting metric chips, recommended investigation, and an `Inspect` button (`L65-L71`) that filters the dashboard to that service.

#### [frontend/src/features/dashboard/components/ServiceTable.tsx](file:///c:/Users/ADMIN/Documents/Downloads/Interview/TASK/Service%20Usage%20Operations%20Dashboard/frontend/src/features/dashboard/components/ServiceTable.tsx)
- `L19–L184` (`ServiceTable`):
  - `L23–L43` (`sortedRows`, `toggleSort`): Client-side sorting across `service`, `requests`, `errors`, `errorRatePct`, `weightedP95Ms`, and `costUsd`.
  - `L121–L178`: Renders rows with `daysReported/expectedDays` gap highlighting (`L137-L139`), status pills (`L170-L174`), and click-to-filter toggling (`L127`).

#### [frontend/src/features/dashboard/components/DataQualityPanel.tsx](file:///c:/Users/ADMIN/Documents/Downloads/Interview/TASK/Service%20Usage%20Operations%20Dashboard/frontend/src/features/dashboard/components/DataQualityPanel.tsx)
- `L11–L109` (`DataQualityPanel`): Collapsible audit panel displaying the 6 data-quality counters (`L14-L21`), missing service-day combinations (`L60-L65`), quarantined record explanations (`L67-L78`), and expandable warning log (`L80-L104`).
