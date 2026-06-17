# AGRICHAIN — Quick judge instructions

## Goal
One-command demo that deploys contracts locally, runs an on-chain demo (mint → list → buy → request loan → repay), starts the backend indexer/API, and validates results.

## Prerequisites
- Node 20+ / npm
- Docker (for Postgres) recommended
- `npx` (comes with Node)
- Git repo with existing Hardhat project and these files:
  - `scripts/deploy.ts`
  - `scripts/demo.ts`
  - `addresses.localhost.json` will be produced by deploy script
  - `backend/` folder with `package.json`, `prisma/` schema, `src/` as scaffolded earlier

## 6 simple commands (judges / testers)
1. Start Postgres (recommended):
```bash
docker run --name agrichain-postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=agrichain -p 5432:5432 -d postgres:15
