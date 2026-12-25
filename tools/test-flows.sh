#!/bin/bash
# Builds the app, starts it on a throwaway database with sample data, and drives it as a customer, technician and admin.
# Needs Docker. Nothing real is touched: the database is new each time and every outside service is switched off.
#   npm run test:flows                 build, test through the app's own web addresses, clean up
#   npm run test:browser               build, use the screens in a real browser, check every screen, clean up
#   tools/test-flows.sh all            both, on one build
#   KEEP=1 npm run test:flows          leave the app and database running afterwards
set -euo pipefail
cd "$(dirname "$0")/.."

WHAT=flows
case "${1:-}" in flows | browser | all) WHAT="$1"; shift ;; esac

NAME="pcc-flows-$$"
PORT="${PORT:-3210}"
LOG="$(mktemp -t pcc-flows)"
PASSWORD="$(openssl rand -hex 16)"
SERVER=""
cleanup() {
  [ -n "$SERVER" ] && kill "$SERVER" 2>/dev/null || true
  docker rm -f "$NAME" >/dev/null 2>&1 || true
}
[ -n "${KEEP:-}" ] || trap cleanup EXIT

if lsof -iTCP:"$PORT" -sTCP:LISTEN -n -P >/dev/null 2>&1; then echo "Port $PORT is in use. Set PORT to another one."; exit 1; fi

docker run -d --name "$NAME" --tmpfs /var/lib/postgresql/data -e POSTGRES_PASSWORD="$PASSWORD" -p 127.0.0.1::5432 postgres:17 >/dev/null
DB_PORT="$(docker port "$NAME" 5432 | head -1 | sed 's/.*://')"
export DATABASE_URL="postgresql://postgres:$PASSWORD@127.0.0.1:$DB_PORT/postgres"
export DIRECT_URL="$DATABASE_URL" SECRET_TOKEN="$(openssl rand -hex 32)" FLOWS_OWNER_PASSWORD="$(openssl rand -hex 12)"
export FLOWS_BASE_URL="http://127.0.0.1:$PORT" NEXT_TELEMETRY_DISABLED=1
# An empty value wins over .env, so no real SMS, storage or monitoring account is ever used by a test.
export MSG91_AUTH_KEY="" ADMIN_ALERT_PHONE="" SUPABASE_URL="" SUPABASE_SERVICE_ROLE_KEY="" SENTRY_DSN="" NEXT_PUBLIC_SENTRY_DSN="" SENTRY_AUTH_TOKEN="" NEXT_PUBLIC_TURNSTILE_SITE_KEY="" TURNSTILE_SECRET_KEY=""

for _ in $(seq 60); do docker exec "$NAME" pg_isready -q -h 127.0.0.1 -U postgres && break; sleep 0.5; done
npx prisma migrate deploy >"$LOG" 2>&1 || { cat "$LOG"; exit 1; }
npx tsx prisma/seed.ts >>"$LOG" 2>&1 || { cat "$LOG"; exit 1; }
npx tsx prisma/create-admin.ts owner@example.com "$FLOWS_OWNER_PASSWORD" "Owner" >>"$LOG" 2>&1
npx tsx prisma/demo.ts >>"$LOG" 2>&1 || { tail -20 "$LOG"; exit 1; }
echo "Database ready with sample data."

# Always a new build: built pages remember the services of the database they were built with.
# The same goes for answers kept from an earlier build, which belong to a database that is gone.
rm -rf .next/cache/fetch-cache
npx next build >"$LOG" 2>&1 || { tail -40 "$LOG"; exit 1; }
echo "App built."
npx next start -p "$PORT" -H 127.0.0.1 >"$LOG" 2>&1 &
SERVER=$!
for _ in $(seq 60); do curl -fs "$FLOWS_BASE_URL/api/services" >/dev/null && break; sleep 0.5; done

STATUS=0
[ "$WHAT" = browser ] || npx vitest run --config vitest.flows.config.mts "$@" || STATUS=$?
[ "$WHAT" = flows ] || npx playwright test "$@" || STATUS=$?
if grep -qiE "error|unhandled" "$LOG"; then echo "--- errors the server reported (broken requests sent on purpose also appear here) ---"; grep -iE "error|unhandled" "$LOG" | sort | uniq -c | sort -rn | head -12; fi
[ -n "${KEEP:-}" ] && echo "Left running: $FLOWS_BASE_URL (process $SERVER, container $NAME)"
exit $STATUS
