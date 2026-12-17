import { env } from "../../../config/env";
import type { DashboardFilterMeta, DashboardResponse } from "../types/dashboard.types";

export async function fetchFilterMeta(signal?: AbortSignal): Promise<DashboardFilterMeta> {
  const response = await fetch(`${env.backendUrl}/api/services`, { signal });
  if (!response.ok) {
    throw new Error(`Failed to load service metadata (${response.status})`);
  }
  return (await response.json()) as DashboardFilterMeta;
}

export async function fetchDashboardSummary(
  params: { service: string; from: string; to: string },
  signal?: AbortSignal,
): Promise<DashboardResponse> {
  const searchParams = new URLSearchParams();
  if (params.service) searchParams.set("service", params.service);
  if (params.from) searchParams.set("from", params.from);
  if (params.to) searchParams.set("to", params.to);

  const response = await fetch(
    `${env.backendUrl}/api/dashboard?${searchParams.toString()}`,
    { signal },
  );
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? `Failed to load dashboard (${response.status})`);
  }
  return (await response.json()) as DashboardResponse;
}
