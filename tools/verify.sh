#!/bin/bash
# Every check, in one command: npm run verify. Run it before saving or publishing a change.
# It needs Docker, the internet (for the security rules) and: brew install semgrep gitleaks osv-scanner
#   npm run verify            everything
#   npm run verify -- quick   only the checks that do not start the app
# bash 3.2, the one macOS ships, must be able to run this.
set -uo pipefail
cd "$(dirname "$0")/.."

IMPECCABLE_VERSION="4.9.1"
for tool in semgrep gitleaks osv-scanner; do
  command -v "$tool" >/dev/null || { echo "$tool is missing. Run: brew install semgrep gitleaks osv-scanner"; exit 1; }
done

OUT="$(mktemp -d -t pcc-verify)"
trap 'rm -rf "$OUT"' EXIT
NAMES=()
PIDS=()
FAILED=()

# Checks that do not depend on each other run side by side. Output is shown only for the ones that fail.
check() {
  local name="$1"
  shift
  "$@" >"$OUT/${#NAMES[@]}" 2>&1 &
  PIDS+=($!)
  NAMES+=("$name")
}
finish() {
  local i
  for i in "${!PIDS[@]}"; do
    if wait "${PIDS[$i]}"; then
      printf 'ok      %s\n' "${NAMES[$i]}"
    else
      printf 'FAILED  %s\n' "${NAMES[$i]}"
      FAILED+=("${NAMES[$i]}")
      tail -60 "$OUT/$i" | sed 's/^/        /'
    fi
  done
  NAMES=()
  PIDS=()
}
# The project's own files: no node_modules, builds or local .env.
project_files_have_no_secrets() {
  local copy="$OUT/files"
  mkdir "$copy"
  git ls-files -z -co --exclude-standard | while IFS= read -r -d '' f; do [ -f "$f" ] && printf '%s\0' "$f"; done | tar cf - --null -T - | tar xf - -C "$copy"
  gitleaks dir --redact --no-banner --verbose --config .gitleaks.toml "$copy"
}

echo "== Code, security and design rules"
check "formatting (Prettier)" npm run -s format:check
check "types (TypeScript)" npm run -s typecheck
check "code rules (ESLint)" npm run -s lint
check "unused files, code and libraries (knip)" npm run -s knip
check "known weak spots in libraries (OSV-Scanner)" osv-scanner scan source -L package-lock.json
check "passwords and keys in the files (gitleaks)" project_files_have_no_secrets
check "passwords and keys in the git history (gitleaks)" gitleaks git --redact --no-banner --verbose .
check "design rules (Impeccable)" npx -y "impeccable@$IMPECCABLE_VERSION" detect src
finish
# These two use every processor core, so they get the computer to themselves.
check "security rules (Semgrep)" semgrep scan --metrics=off --error --quiet --config p/typescript --config p/react --config p/secrets --config p/owasp-top-ten src prisma tests tools next.config.mjs
finish
check "small tests (Vitest)" npm test
finish

if [ "${1:-}" != quick ]; then
  echo "== The running app, on a throwaway database"
  tools/test-flows.sh all || FAILED+=("running app tests")
fi

if [ "${#FAILED[@]}" -gt 0 ]; then
  echo
  echo "NOT READY. Failed:"
  printf '  - %s\n' "${FAILED[@]}"
  exit 1
fi
echo
echo "All checks passed."
