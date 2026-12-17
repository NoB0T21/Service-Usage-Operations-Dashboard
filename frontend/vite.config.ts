import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const port = Number(env.VITE_PORT || 5173);
  const backendUrl = env.VITE_BACKEND_URL || "http://localhost:3001";

  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: Number.isFinite(port) ? port : 5173,
      proxy: {
        "/api": {
          target: backendUrl,
          changeOrigin: true,
        },
      },
    },
  };
});
