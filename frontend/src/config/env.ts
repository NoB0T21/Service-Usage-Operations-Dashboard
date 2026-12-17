function readNumber(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

const backendUrlRaw = import.meta.env.VITE_BACKEND_URL ?? "http://localhost:3001";

export const env = {
  backendUrl: backendUrlRaw.replace(/\/+$/, ""),
  thresholds: {
    errorWarningPct: readNumber(import.meta.env.VITE_ERROR_WARNING_PCT, 0.75),
    errorCriticalPct: readNumber(import.meta.env.VITE_ERROR_CRITICAL_PCT, 1.5),
    tableErrorCriticalPct: readNumber(import.meta.env.VITE_TABLE_ERROR_CRITICAL_PCT, 1.0),
    p95WarningMs: readNumber(import.meta.env.VITE_P95_WARNING_MS, 250),
    p95CriticalMs: readNumber(import.meta.env.VITE_P95_CRITICAL_MS, 500),
  },
} as const;
