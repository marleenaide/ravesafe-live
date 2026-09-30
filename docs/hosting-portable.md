# Provider-neutral hosting

RaveSafe is deployable as a normal Nitro Node server and must not depend on one hosting vendor.

## Build and runtime contract

- Build: `bun install --frozen-lockfile && bun run build:portable`
- Start: `bun run start`
- Runtime: Node.js 22+
- Host: `0.0.0.0`
- Port: supplied by the provider through `PORT`
- Container: the root `Dockerfile` is the canonical portable production image

The same image can run on Railway, Render, Fly.io, a VPS, Kubernetes, or any container platform.

## Required environment variables

Public build-time variables:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`
- `VITE_SUPABASE_PROJECT_ID` (recommended; otherwise derived from the URL)

Server-only secrets:

- `SUPABASE_SERVICE_ROLE_KEY`
- `ADMIN_ACCESS_KEY`
- `ADMIN_SESSION_SECRET`

Feature-specific server secrets remain optional and degrade gracefully:

- `GROQ_API_KEY`
- `AI_GATEWAY_BASE_URL`
- `AI_GATEWAY_API_KEY`
- `AI_GATEWAY_MODEL`
- `GEMINI_API_KEY`
- `ELEVENLABS_API_KEY`
- `ELEVENLABS_AGENT_ID`
- `GITHUB_TOKEN`

Never commit secret values.

## Release policy

Production hosting must have at least one non-Vercel deployment path that passes:

1. dependency/security checks,
2. typecheck,
3. Marleen and admin security regression tests,
4. portable Node build,
5. browser E2E,
6. critical-route smoke checks.

Vercel-specific telemetry is intentionally not required for the application runtime. Internal RaveSafe analytics remain provider-neutral.
