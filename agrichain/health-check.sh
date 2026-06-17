#!/usr/bin/env bash
# health-check.sh — quick checks for local demo readiness
set -euo pipefail

echo "=== AGRICHAIN HEALTH CHECK ==="

# 1) RPC
RPC="http://127.0.0.1:8545"
echo -n "Checking Ethereum RPC ($RPC) ... "
if curl -sS "$RPC" >/dev/null 2>&1; then echo "OK"; else echo "NO (start npx hardhat node)"; fi

# 2) Backend
echo -n "Checking Backend (http://127.0.0.1:4000/health) ... "
if curl -sS http://127.0.0.1:4000/health >/dev/null 2>&1; then echo "OK"; else echo "NO (start backend with 'cd backend && npm run dev')"; fi

# 3) Postgres
echo -n "Checking Postgres (localhost:5432) ... "
if command -v pg_isready >/dev/null 2>&1 && pg_isready -q -h localhost -p 5432; then echo "OK"; else echo "pg_isready not OK (start docker run -p 5432:5432 postgres:15)"; fi

# 4) Addresses file
if [ -f "addresses.localhost.json" ]; then
  echo "addresses.localhost.json found."
  jq -r 'keys[]' addresses.localhost.json 2>/dev/null || echo "(file present but jq not available to parse)"
else
  echo "addresses.localhost.json NOT found. Run deploy script."
fi

echo "=== HEALTH CHECK COMPLETE ==="
