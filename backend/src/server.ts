import { buildApp } from "./app.js";
import { env } from "./config/env.js";
import { loadUsageDataset } from "./features/usage/usage.loader.js";

async function start() {
  const dataset = await loadUsageDataset(env.datasetPath);
  const app = await buildApp(dataset, { corsOrigins: env.corsOrigins });

  await app.listen({ port: env.port, host: env.host });
  console.log(
    `Backend listening on http://localhost:${env.port} (CORS origins: ${env.corsOrigins.join(", ")}, loaded ${dataset.dataQuality.cleanRecordCount}/${dataset.dataQuality.rawRecordCount} records)`,
  );
}

start().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
