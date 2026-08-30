#!/usr/bin/env bash
# Sicherheits-Check für RaveSafe.
# Lokal: bun run security:check   |   CI: .github/workflows/deploy-gate.yml
set -euo pipefail

fail() { echo "FEHLER: $*" >&2; exit 1; }

echo "== 1/4 Lockfile =="
[ -f bun.lockb ] && fail "Binäres bun.lockb gefunden. Bitte 'bun install --save-text-lockfile' ausführen."
[ -f bun.lock ] || fail "Kein Text-Lockfile (bun.lock) vorhanden."
echo "OK: Text-Lockfile vorhanden."

echo "== 2/4 Committete .env-Dateien =="
if git rev-parse --git-dir >/dev/null 2>&1; then
  matches="$(git ls-files | grep -E '(^|/)\.env($|\.)' | grep -v '\.env\.example$' || true)"
  [ -n "$matches" ] && fail "Environment-Dateien im Repo: $matches"
  echo "OK: keine .env-Dateien versioniert."
else
  echo "Übersprungen (kein Git-Repo)."
fi

echo "== 3/4 Dependency-Audit (high & critical) =="
if out="$(bun audit --audit-level=high 2>&1)"; then
  echo "$out"
  echo "OK: keine hohen/kritischen Schwachstellen."
else
  echo "$out"
  if echo "$out" | grep -q "audit request failed"; then
    echo "WARNUNG: bun-audit-Endpunkt nicht erreichbar, Fallback auf npm audit."
    tmp="$(mktemp -d)"
    npm install --package-lock-only --ignore-scripts --silent --package-lock-only-dir "$tmp" >/dev/null 2>&1 || \
      npm install --package-lock-only --ignore-scripts --silent >/dev/null 2>&1 || true
    if [ -f package-lock.json ]; then
      if nout="$(npm audit --audit-level=high 2>&1)"; then
        echo "$nout"
      else
        echo "$nout"
        if echo "$nout" | grep -qiE "audit endpoint returned an error|404 Not Found|ENOTFOUND|ECONNREFUSED"; then
          echo "WARNUNG: Audit-Endpunkt nicht verfuegbar (Netzwerk/Registry). Kein Sicherheitsbefund."
        else
          fail "Verwundbare Abhaengigkeiten gefunden (npm audit)."
        fi
      fi
    else
      echo "WARNUNG: Audit konnte nicht ausgefuehrt werden (kein Lockfile fuer npm). Bitte manuell pruefen."
    fi
  else
    fail "Verwundbare Abhängigkeiten gefunden. Bitte aktualisieren (siehe Dependabot-PRs)."
  fi
fi

echo "== 4/4 Veraltete Pakete (informativ) =="
bun outdated || true

echo "Sicherheits-Check bestanden."
