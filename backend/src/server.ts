import { buildApp } from "./app.js";
import { env } from "./config/env.js";
import { loadUsageDataset } from "./features/usage/usage.loader.js";

async function start() {
  const dataset = await loadUsageDataset(env.datasetPath);
  const app = await buildApp(dataset, { corsOrigins: env.corsOrigins });

  const port = Number(process.env.PORT ?? env.port);
  const host = env.host || "0.0.0.0";

  await app.listen({ port, host });
  console.log(
    `Backend listening on http://localhost:${port} (CORS origins: ${env.corsOrigins.join(", ")}, loaded ${dataset.dataQuality.cleanRecordCount}/${dataset.dataQuality.rawRecordCount} records)`,
  );
}

start().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
