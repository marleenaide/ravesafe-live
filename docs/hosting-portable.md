# Provider-neutral hosting

RaveSafe is deployable as a normal Nitro Node server and must not depend on one hosting vendor.

## Build and runtime contract

- Build: `bun install --frozen-lockfile && bun run build:portable`
- Start: `bun run start`
- Runtime: Node.js 22+
- Host: `0.0.0.0`
- Port: supplied by the provider through `PORT`
- Container: the root `Dockerfile` is the canonical portable production image

An image built for the configured Supabase project can run on Railway, Render, Fly.io, a VPS, Kubernetes, or any container platform.

## Required environment variables

Public build-time variables (Docker build arguments; also retained in the runtime image):
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`
- `VITE_SUPABASE_PROJECT_ID` (recommended)

The Docker runner retains these public values so server-side clients can resolve
the same project as the browser. For a non-Docker deployment, set
`SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` at runtime (the matching
`VITE_SUPABASE_*` variables are also supported). Rebuild the image when changing
the browser's public project configuration; overriding only server values can
point browser and server at different projects.

Server-only secrets (inject at runtime, never as Docker build arguments):
- `SUPABASE_SERVICE_ROLE_KEY`
- `ADMIN_ACCESS_KEY`
- `ADMIN_SESSION_SECRET`

Optional feature-provider secrets remain server-side and degrade gracefully when absent.

## Release policy

A non-Vercel deployment path must pass dependency/security checks, typecheck, Marleen regression tests, browser E2E, a portable Node build, and critical-route smoke checks before becoming the production fallback.

Railway is the first independent fallback deployment target; additional providers can reuse the same Docker image.


## GitHub Actions direct upload

RaveSafe can deploy to Railway without Railway's GitHub App reading the private repository.

The workflow `.github/workflows/railway-deploy.yml` uploads the checked-out `main` source directly with the official Railway CLI.

One-time requirement:

- add a Railway **Project Token** as the GitHub Actions secret `RAILWAY_TOKEN`

The token is environment-scoped and must never be committed. Until the secret exists, the workflow exits successfully without deploying. Once configured, every push to `main` can deploy through `railway up`.
