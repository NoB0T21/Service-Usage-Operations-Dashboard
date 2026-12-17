import cors from "@fastify/cors";
import Fastify, { type FastifyInstance } from "fastify";
import { registerUsageRoutes } from "./features/usage/usage.routes.js";
import type { DatasetLoadResult } from "./features/usage/usage.types.js";

export async function buildApp(dataset: DatasetLoadResult): Promise<FastifyInstance> {
  const app = Fastify({ logger: false });
  await app.register(cors, { origin: true });
  registerUsageRoutes(app, dataset);
  return app;
}
