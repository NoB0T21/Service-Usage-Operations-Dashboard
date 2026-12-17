import { buildApp } from "./app.js";
import { loadUsageDataset } from "./features/usage/usage.loader.js";

const PORT = Number(process.env.PORT ?? 3001);
const HOST = process.env.HOST ?? "0.0.0.0";

async function start() {
  const dataset = await loadUsageDataset();
  const app = await buildApp(dataset);

  await app.listen({ port: PORT, host: HOST });
  console.log(
    `Backend listening on http://localhost:${PORT} (loaded ${dataset.dataQuality.cleanRecordCount}/${dataset.dataQuality.rawRecordCount} records)`,
  );
}

start().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
