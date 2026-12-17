import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const BACKEND_ROOT = path.resolve(__dirname, "../..");

function loadDotEnv(envFilePath: string): void {
  if (!existsSync(envFilePath)) return;

  const content = readFileSync(envFilePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;

    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;

    const key = line.slice(0, eqIdx).trim();
    let value = line.slice(eqIdx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (key && process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

loadDotEnv(path.join(BACKEND_ROOT, ".env"));

function readNumber(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function parseOrigins(raw: string): string[] {
  return raw
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}

const frontendUrl = process.env.FRONTEND_URL ?? "http://localhost:5173";
const datasetPathRaw = process.env.DATASET_PATH ?? "./data/service-usage.json";

export const env = {
  port: readNumber("PORT", 3001),
  host: process.env.HOST ?? "0.0.0.0",
  frontendUrl,
  corsOrigins: parseOrigins(frontendUrl),
  datasetPath: path.isAbsolute(datasetPathRaw)
    ? datasetPathRaw
    : path.resolve(BACKEND_ROOT, datasetPathRaw),
  alerts: {
    minDaysForRegression: readNumber("ALERT_MIN_DAYS_FOR_REGRESSION", 6),
    recentMinDays: readNumber("ALERT_RECENT_MIN_DAYS", 3),
    errorRateMinPct: readNumber("ALERT_ERROR_RATE_MIN_PCT", 1.5),
    errorRateMultiplier: readNumber("ALERT_ERROR_RATE_MULTIPLIER", 2),
    latencyMinMs: readNumber("ALERT_LATENCY_MIN_MS", 500),
    latencyMultiplier: readNumber("ALERT_LATENCY_MULTIPLIER", 2),
    criticalErrorRatePct: readNumber("ALERT_CRITICAL_ERROR_RATE_PCT", 2),
    criticalLatencyMs: readNumber("ALERT_CRITICAL_LATENCY_MS", 1000),
    baselineLatencyMs: readNumber("ALERT_BASELINE_LATENCY_MS", 750),
  },
} as const;
