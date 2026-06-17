#!/usr/bin/env bash
# demo.sh — automated local demo: start node, deploy, run demo, start backend, validate indexing, produce demo-output/summary.json
# Usage: ./demo.sh
set -euo pipefail
IFS=$'\n\t'

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
TMP_DIR="$ROOT_DIR/tmp_demo"
OUT_DIR="$ROOT_DIR/demo-output"
BACKEND_DIR="$ROOT_DIR/backend"

mkdir -p "$TMP_DIR" "$OUT_DIR"

echo "=== AGRICHAIN DEMO: starting local demo automation ==="
echo "ROOT_DIR: $ROOT_DIR"
echo

# Helper: wait for HTTP endpoint
wait_for_http() {
  local url=$1
  local timeout=${2:-30}
  echo "Waiting for $url (timeout ${timeout}s)..."
  for i in $(seq 1 $timeout); do
    if curl -sS "$url" >/dev/null 2>&1; then
      echo " -> $url is up"
      return 0
    fi
    sleep 1
  done
  echo "ERROR: $url not responding after ${timeout}s"
  return 1
}

# 1) Ensure Postgres (judge may run separately)
echo "1) Checking Postgres (default: localhost:5432)"
if ! pg_isready -q -h localhost -p 5432 >/dev/null 2>&1; then
  echo "Postgres not responding on localhost:5432. Please start it (see JUDGE_README.md)."
  # continue anyway; backend may create sqlite fallback if configured
else
  echo "Postgres OK"
fi
echo

# 2) Start Hardhat node in background
echo "2) Starting Hardhat node (npx hardhat node)..."
# Kill any existing background hardhat from previous run if pid file exists
if [ -f "$TMP_DIR/hardhat.pid" ]; then
  oldpid=$(cat "$TMP_DIR/hardhat.pid")
  if ps -p "$oldpid" >/dev/null 2>&1; then
    echo "Killing previous hardhat node (pid $oldpid)"
    kill "$oldpid" || true
  fi
  rm -f "$TMP_DIR/hardhat.pid"
fi

nohup npx hardhat node >"$TMP_DIR/hardhat.log" 2>&1 &
HARDHAT_PID=$!
echo $HARDHAT_PID > "$TMP_DIR/hardhat.pid"
echo "Hardhat node started (pid=$HARDHAT_PID). Logs: $TMP_DIR/hardhat.log"
wait_for_http "http://127.0.0.1:8545" 20

# 3) Deploy contracts to localhost
echo
echo "3) Deploying contracts to localhost..."
npx hardhat run scripts/deploy.ts --network localhost | tee "$TMP_DIR/deploy.log"
# Expect addresses written to addresses.localhost.json (your deploy script should do this)
if [ ! -f "$ROOT_DIR/addresses.localhost.json" ]; then
  echo "ERROR: addresses.localhost.json not found in repo root. Ensure deploy script writes it."
  echo "Check $TMP_DIR/deploy.log"
  exit 1
fi
echo "Deploy finished. Addresses file present."
echo

# 4) Start backend (indexer + API)
echo "4) Starting backend (indexer + API)..."
pushd "$BACKEND_DIR" >/dev/null
# Install deps if missing
if [ ! -d "node_modules" ]; then
  echo "Installing backend dependencies..."
  npm ci
fi

# Prepare .env if absent
if [ ! -f ".env" ]; then
  if [ -f ".env.example" ]; then
    cp .env.example .env
    echo "Copied .env.example -> .env. Please edit .env for WEB3STORAGE_API_KEY if you want real IPFS pinning."
  else
    echo "No .env.example found—creating minimal .env from template"
    cat > .env <<EOF
RPC_URL=http://127.0.0.1:8545
CONTRACTS_JSON_PATH=../addresses.localhost.json
ARTIFACTS_DIR=../artifacts/contracts
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/agrichain
PORT=4000
WEB3STORAGE_API_KEY=
EOF
  fi
fi

# Prisma generate & push (non-interactive)
npx prisma generate
npx prisma db push

# Start backend in background
nohup npm run dev >"$TMP_DIR/backend.log" 2>&1 &
BACKEND_PID=$!
echo $BACKEND_PID > "$TMP_DIR/backend.pid"
echo "Backend started (pid=$BACKEND_PID). Logs: $TMP_DIR/backend.log"
popd >/dev/null

wait_for_http "http://127.0.0.1:4000/health" 30

# 5) Run the on-chain demo script (your scripts/demo.ts)
echo
echo "5) Running on-chain demo script (scripts/demo.ts) — this performs mint/list/buy/loan/repay"
npx hardhat run scripts/demo.ts --network localhost | tee "$TMP_DIR/demo_onchain.log"
echo "On-chain demo completed. Logs: $TMP_DIR/demo_onchain.log"
echo

# 6) Wait for indexer to pick up events
echo "6) Waiting for backend indexer to process events (5-10s)..."
sleep 8

# 7) Validate API endpoints and collect sample data
echo "7) Validating API endpoints and collecting demo summary..."

API_BASE="http://127.0.0.1:4000"
LISTINGS_JSON="$OUT_DIR/listings.json"
LOANS_JSON="$OUT_DIR/loans.json"

curl -sS "$API_BASE/api/listings" -o "$LISTINGS_JSON" || true
curl -sS "$API_BASE/api/loans/" -o "$LOANS_JSON" || true

# Small JSON parser fallback (works without jq)
node - <<'NODE' > "$OUT_DIR/summary.json"
const fs = require('fs');
function load(p){ try { return JSON.parse(fs.readFileSync(p,'utf8')); } catch(e){ return null; } }
const listings = load(process.argv[1]) || [];
const loans = load(process.argv[2]) || [];
const out = {
  timestamp: new Date().toISOString(),
  listingsCount: Array.isArray(listings) ? listings.length : 0,
  loansCount: Array.isArray(loans) ? loans.length : 0,
  sampleListing: (Array.isArray(listings) && listings[0]) ? listings[0] : null,
  sampleLoan: (Array.isArray(loans) && loans[0]) ? loans[0] : null
};
fs.writeFileSync(process.argv[3], JSON.stringify(out, null, 2));
NODE
"$LISTINGS_JSON" "$LOANS_JSON" "$OUT_DIR/summary.json"

echo "Summary written to $OUT_DIR/summary.json"
cat "$OUT_DIR/summary.json"
echo

# 8) PASS/FAIL heuristic
LISTINGS_COUNT=$(node -e "console.log(require('./$OUT_DIR/summary.json').listingsCount)")
LOANS_COUNT=$(node -e "console.log(require('./$OUT_DIR/summary.json').loansCount)")

if [ "$LISTINGS_COUNT" -ge 1 ] && [ "$LOANS_COUNT" -ge 1 ]; then
  echo "DEMO RESULT: PASS — Listings and Loans present in backend index"
  echo "PASS" > "$OUT_DIR/result.txt"
else
  echo "DEMO RESULT: FAIL — expected at least 1 listing and 1 loan indexed"
  echo "FAIL" > "$OUT_DIR/result.txt"
  echo "Check logs: $TMP_DIR/backend.log and $TMP_DIR/demo_onchain.log"
fi

echo
echo "=== Demo complete. Outputs in $OUT_DIR and logs in $TMP_DIR ==="
echo "Tips:"
echo " - To stop background services: kill $(cat $TMP_DIR/hardhat.pid 2>/dev/null || echo 'N/A') $(cat $TMP_DIR/backend.pid 2>/dev/null || echo 'N/A')"
echo " - View backend logs: tail -f $TMP_DIR/backend.log"
echo
