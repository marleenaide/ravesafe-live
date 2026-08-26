# Security

## Environment variables

Never commit `.env` files, API keys, service-role keys, access tokens, or database credentials. Use `.env.example` as the template for local development and configure production secrets in the deployment provider.

If a secret was ever committed, remove it from the repository and rotate it immediately. Removing the file from the current branch does not erase it from Git history.

## Reporting a vulnerability

Please do not publish credentials or exploit details in a public issue. Contact the project maintainer privately with reproduction steps and the affected component.

## Automatische CI-Checks

Bei jedem Push auf `main`/`fix/**` und bei Pull Requests laufen zwei Jobs
(`.github/workflows/ci.yml`):

**Job `quality`** – `bun install --frozen-lockfile`, `bun run lint`,
`bun run typecheck`, `bun run build`.

**Job `security`**

- Lockfile-Guard: bricht ab, wenn eine binäre `bun.lockb` existiert oder
  `bun.lock` nicht zu `package.json` passt.
- `bun audit --audit-level=high` – schlägt bei High-/Critical-Schwachstellen fehl.
- Guard gegen versehentlich committete `.env`-Dateien (`.env.example` ausgenommen).

Lokal reproduzieren:

```bash
bun install --frozen-lockfile
bun run lint && bun run typecheck && bun run build
bun audit --audit-level=high
```

## Datenbank-Zugriff

`public.user_roles` ist ausschließlich für `authenticated` lesbar (eigene Rolle
bzw. alle Rollen für Admins über `has_role()`); `anon` hat weder Grants noch
Policies. Rollen werden nie im Profil gespeichert.
