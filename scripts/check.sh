#!/usr/bin/env bash
# The checks that have to pass before a PR. Runs from a fresh clone on Ubuntu, in cloud
# sessions and in CI. Runs every check, ends with a list of what failed, and exits 1 if
# anything did. Usage: bash scripts/check.sh
set -u
cd "$(dirname "$0")/.."

failed=()
skipped=()
run() {  # run NAME COMMAND...
  local name=$1; shift
  echo "==> $name"
  if "$@"; then echo "ok: $name"; else echo "FAILED: $name"; failed+=("$name"); fi
}
skip() { echo "==> $1: SKIPPED ($2)"; skipped+=("$1 ($2)"); }
finish() {
  [ ${#skipped[@]} -gt 0 ] && { echo "Skipped:"; printf '  - %s\n' "${skipped[@]}"; }
  if [ ${#failed[@]} -gt 0 ]; then echo "Failed:"; printf '  - %s\n' "${failed[@]}"; exit 1; fi
  echo "All checks passed."
}

[ -d node_modules ] || npm ci --no-audit --no-fund
run "lint" npx eslint .
run "typecheck" npx tsc --noEmit
# The contract check needs the backend's openapi.yaml: ../tallyo-backend, or OPENAPI_PATH (as CI sets it).
spec=${OPENAPI_PATH:-../tallyo-backend/openapi.yaml}
if [ -f "$spec" ]; then
  run "API types match openapi.yaml" env OPENAPI_PATH="$spec" npm run --silent check:api-contract
else
  skip "API contract check" "no $spec; check out tallyo-backend next to this repo"
fi
finish
