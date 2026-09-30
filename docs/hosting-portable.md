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
- `VITE_SUPABASE_PROJECT_ID` (recommended)

Server-only secrets:
- `SUPABASE_SERVICE_ROLE_KEY`
- `ADMIN_ACCESS_KEY`
- `ADMIN_SESSION_SECRET`

Optional feature-provider secrets remain server-side and degrade gracefully when absent.

## Release policy

A non-Vercel deployment path must pass dependency/security checks, typecheck, Marleen regression tests, browser E2E, a portable Node build, and critical-route smoke checks before becoming the production fallback.

Railway is the first independent fallback deployment target; additional providers can reuse the same Docker image.
