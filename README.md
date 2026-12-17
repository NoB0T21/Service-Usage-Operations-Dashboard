# Service Usage Operations Dashboard

Full-stack operations dashboard for monitoring service request volume, error rates, p95 latency, cloud spend, automated health alerts, and dataset quality.

## Tech Stack

- **Backend**: Node.js, Fastify, TypeScript, Vitest
- **Frontend**: React, TypeScript, Vite, Tailwind CSS, Recharts
- **Data**: `data/service-usage.json` (in-memory cleaned & aggregated)

## Project Structure

```text
├── data/service-usage.json
├── backend/
│   └── src/
│       ├── app.ts
│       ├── server.ts
│       └── features/usage/
│           ├── usage.types.ts
│           ├── usage.loader.ts
│           ├── usage.service.ts
│           ├── usage.routes.ts
│           └── usage.service.test.ts
└── frontend/
    └── src/
        ├── App.tsx
        └── features/dashboard/
            ├── api/usageApi.ts
            ├── types/dashboard.types.ts
            ├── hooks/useDashboardData.ts
            └── components/
```

## Run With One Command

```bash
npm install
npm run dev
```

- Frontend: `http://localhost:5173` (proxies `/api` to backend)
- Backend API: `http://localhost:3001`

## Tests & Build

```bash
npm test
npm run build
```

## API Endpoints

- `GET /api/health`
- `GET /api/services`
- `GET /api/dashboard?service=all&from=2026-10-01&to=2026-10-30`
