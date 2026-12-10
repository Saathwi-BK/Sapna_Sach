# Deal and Trust Backend

The deal backend is a Node.js, TypeScript, and Express service for Sapna_Sach's trade and trust features.

## Requirements

- Node.js 20 or newer
- npm

## Run locally

From `backend/match_trade/deal/` in PowerShell:

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

Set `PORT` (defaults to `3000`) in `.env` if needed. `DATABASE_URL` is reserved for the PostgreSQL connection used by Prisma.

Check the health endpoint at `http://localhost:3000/api/trade/deal/health`.

## Build and tests

```powershell
npm test
npm run build
npm start
```
