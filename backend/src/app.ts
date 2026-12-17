import cors from "@fastify/cors";
import Fastify, { type FastifyInstance } from "fastify";
import { env } from "./config/env.js";
import { registerUsageRoutes } from "./features/usage/usage.routes.js";
import type { DatasetLoadResult } from "./features/usage/usage.types.js";

export interface BuildAppOptions {
  corsOrigins?: string[];
}

export async function buildApp(
  dataset: DatasetLoadResult,
  options: BuildAppOptions = {},
): Promise<FastifyInstance> {
  const app = Fastify({ logger: false });
  const allowedOrigins = options.corsOrigins ?? env.corsOrigins;

  await app.register(cors, {
    origin: allowedOrigins,
  });

  registerUsageRoutes(app, dataset);
  return app;
}
