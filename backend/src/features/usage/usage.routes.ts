import type { FastifyInstance } from "fastify";
import { buildDashboardSummary, getFilterMeta } from "./usage.service.js";
import type { DatasetLoadResult } from "./usage.types.js";

interface DashboardQuery {
  service?: string;
  from?: string;
  to?: string;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function registerUsageRoutes(app: FastifyInstance, dataset: DatasetLoadResult): void {
  app.get("/api/health", async () => {
    return { status: "ok" };
  });

  app.get("/", async () => {
    return { status: "ok" };
  });

  app.get("/api/services", async () => {
    return getFilterMeta(dataset.records);
  });

  app.get<{ Querystring: DashboardQuery }>("/api/dashboard", async (request, reply) => {
    const { service, from, to } = request.query;

    if (from && !ISO_DATE_RE.test(from)) {
      return reply.status(400).send({ error: "Invalid 'from' date. Expected YYYY-MM-DD." });
    }
    if (to && !ISO_DATE_RE.test(to)) {
      return reply.status(400).send({ error: "Invalid 'to' date. Expected YYYY-MM-DD." });
    }
    if (from && to && from > to) {
      return reply.status(400).send({ error: "'from' date cannot be after 'to' date." });
    }

    return buildDashboardSummary(dataset.records, dataset.dataQuality, { service, from, to });
  });
}
