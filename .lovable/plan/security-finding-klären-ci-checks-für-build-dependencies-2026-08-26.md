# Security-Finding klären + CI-Checks für Build & Dependencies

## 1. Finding "Anonymous Access Policies" (public.user_roles)

Geprüft in der Datenbank: beide Policies auf `public.user_roles`
(`Admins can read all roles`, `Users can read own roles`) sind bereits
ausschließlich auf die Rolle `authenticated` eingeschränkt, und die Tabelle hat
aktuell **gar keine** Tabellen-Grants an `anon`. Anonyme Zugriffe sind damit
nicht möglich — der Scanner meldet hier einen False Positive.

Geplant:

- Migration, die die beiden Policies explizit neu anlegt mit
  `TO authenticated` plus zusätzlicher `auth.uid() IS NOT NULL`-Bedingung, damit
  der Scanner die Absicht eindeutig erkennt.
- Grants sauber setzen: `GRANT SELECT ON public.user_roles TO authenticated;`
  und `GRANT ALL ... TO service_role;` — kein `anon`. (Aktuell fehlen die Grants
  komplett; Lesezugriff eigener Rollen über die Data API würde sonst scheitern.)
- Finding anschließend als bearbeitet/ignoriert markieren und die
  Security-Memory entsprechend ergänzen, damit künftige Scans es nicht erneut
  als Risiko werten.

## 2. Automatische CI-Checks beim Push

Die bestehende Datei `.github/workflows/ci.yml` (Lint + Build über npm) wird
erweitert bzw. auf Bun umgestellt, passend zum Projekt-Lockfile `bun.lock`:

- **Job `quality`**: Bun-Setup, `bun install --frozen-lockfile`,
  danach `bun run lint`, `tsc --noEmit` (Typecheck) und `bun run build`.
- **Neuer Job `security`** (läuft parallel):
  - `bun audit --audit-level=high` als Dependency-Sicherheitscheck
    (schlägt bei High/Critical fehl).
  - Lockfile-Guard: Schritt, der abbricht, falls eine binäre `bun.lockb`
    existiert oder `bun.lock` nach `bun install --frozen-lockfile` verändert
    wurde (verhindert Drift zwischen `package.json` und Lockfile).
  - `gitleaks`-artiger Basis-Check entfällt; stattdessen ein einfacher
    Grep-Guard gegen versehentlich committete `.env`-Dateien.
- Trigger bleibt: Push auf `main`/`fix/**` und Pull Requests auf `main`;
  `concurrency` und `permissions: contents: read` bleiben erhalten.
- Ein kurzer Abschnitt in `SECURITY.md` beschreibt, was die CI prüft und wie man
  Findings lokal reproduziert (`bun audit`, `bun run build`).

## Technische Details

- Migration nur auf `public.user_roles`; `has_role()` bleibt unverändert
  (SECURITY DEFINER, wird von RLS-Policies anderer Tabellen genutzt).
- Keine Änderungen an App-Code, UI oder Auth-Flow.
- CI-Workflow nutzt `oven-sh/setup-bun@v2`; Build-Schritt braucht keine
  Secrets, da die Supabase-Werte publishable sind bzw. beim Build optional
  aufgelöst werden.
