# Provider-neutral hosting

RaveSafe is intentionally deployable without Vercel.

## Runtime contract

The portable production target is Nitro's standalone Node server:

```bash
bun run build:portable
bun run start
```

The resulting server lives in `.output/` and reads server-side secrets only at runtime.
The container binds to `0.0.0.0` and respects the hosting provider's `PORT`.

## Docker

The root `Dockerfile` is the canonical portable deployment artifact.

The image does not require environment-specific build arguments. Public Supabase values are
read from runtime environment variables by the server and injected into the SSR HTML before
hydration. Server-side credentials such as `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_ACCESS_KEY`,
AI provider keys and GitHub tokens remain runtime-only and are never written into the image.

## Railway

Railway automatically detects a root-level `Dockerfile`. Connect the GitHub repository, select
the release branch, configure the variables from `.env.example`, and expose the generated
service domain. No `railway.json` is committed because Railway's legacy Config as Code flow is
deprecated for new services.

Use the same required variables as production. Public and private configuration is supplied to
the running container; rebuilding the image is not required just to change a public Supabase URL
or publishable key.

## Render

`render.yaml` defines a Docker web service and uses `/notfall` as the health check. Values marked
`sync: false` must be entered in Render and are not stored in Git.

Render may expose service variables to Docker builds, but the RaveSafe Dockerfile deliberately
does not consume environment-specific build arguments. Public and private configuration is read
only by the running service.

## DNS cutover

Do not point `ravesafe.app` at a new provider until all of these are true:

1. the exact release commit builds successfully;
2. database migrations for that release are applied to the correct production Supabase project;
3. `RAVESAFE_SMOKE_URL=https://<candidate-host> bun run test:production` passes;
4. `/notfall` still exposes the direct 112 action;
5. `/admin` remains protected and no secret is present in client assets;
6. the candidate host has HTTPS and the expected security headers.

After DNS cutover, run the production smoke suite again against `https://ravesafe.app`.

## Vercel compatibility

Vercel remains supported. On Vercel, Nitro uses the `vercel` preset and the existing Frankfurt
function placement hint. Vercel Analytics/Speed Insights render only when
`VITE_ENABLE_VERCEL_ANALYTICS=true` (automatically enabled for normal Vercel builds).

A hosting-provider suspension must never be worked around by moving the same suspended account or
billing obligation to another account. The portable path exists for ordinary provider migration,
resilience and avoiding single-provider lock-in.
