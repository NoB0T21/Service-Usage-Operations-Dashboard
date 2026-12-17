import { buildApp } from "./app.js";
import { env } from "./config/env.js";
import { loadUsageDataset } from "./features/usage/usage.loader.js";

let appPromise: ReturnType<typeof buildApp> | null = null;

async function getReadyApp() {
  if (!appPromise) {
    appPromise = (async () => {
      const dataset = await loadUsageDataset(env.datasetPath);
      const app = await buildApp(dataset, { corsOrigins: env.corsOrigins });
      await app.ready();
      return app;
    })();
  }
  return appPromise;
}

if (!process.env.VERCEL) {
  getReadyApp()
    .then(async (app) => {
      await app.listen({ port: env.port, host: env.host });
      console.log(`Backend listening on http://${env.host}:${env.port}`);
    })
    .catch((err) => {
      console.error("Failed to start server:", err);
      process.exit(1);
    });
}

export default async function handler(req: any, res: any) {
  const app = await getReadyApp();
  app.server.emit("request", req, res);
}