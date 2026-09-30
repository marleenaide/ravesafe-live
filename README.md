# RaveSafe

RaveSafe is a harm-reduction web application for safer nightlife and informed decisions.

Stack: [TanStack Start](https://tanstack.com/start) (React 19, Vite 7) · [Nitro](https://nitro.build) server ·
[Supabase](https://supabase.com) (Postgres, Auth, pgvector) · portable Nitro deployment on Vercel or a standard Node/Docker host.

## Requirements

- Node.js **22+**
- npm or [Bun](https://bun.sh) (the committed lockfile is `bun.lock`; CI builds with Bun)

## Development

```bash
bun install        # or: npm install
cp .env.example .env   # fill in at least the Supabase values
bun run dev        # http://localhost:8080
```

Never commit `.env` files or production credentials.

## Verification

```bash
bun run lint
bun run typecheck
bun run build:portable              # standalone Node server in .output/
bun run build:vercel                # Vercel Build Output API
```

The canonical portable runtime is `node_server` and starts with `bun run start`.
The root Dockerfile packages that output without baking server-side secrets into the image.
See [provider-neutral hosting](docs/provider-neutral-hosting.md).

## Deployment

### Vercel

1. Import the GitHub repository in Vercel. The framework preset should be detected as
   _TanStack Start_ (Nitro applies its `vercel` preset automatically and emits `.vercel/output`) —
   no `vercel.json` needed. Node.js version: 22.x.
2. Add the environment variables from [`.env.example`](.env.example) under
   _Project → Settings → Environment Variables_. Public Supabase values are injected into the SSR HTML at runtime; Vercel still applies environment changes through a new deployment.
3. Custom domain: add it in Vercel and configure the DNS records at the domain provider.

### Portable Node / Docker

Railway and Render can deploy the root `Dockerfile` directly. Render also has a checked-in
`render.yaml` blueprint. Configure the same variables from [`.env.example`](.env.example), keeping
server secrets runtime-only. Before DNS cutover, run `RAVESAFE_SMOKE_URL=https://<candidate> bun run test:production`.

### Required environment variables

| Variable                        | Scope           | Purpose                       |
| ------------------------------- | --------------- | ----------------------------- |
| `VITE_SUPABASE_URL`             | public runtime  | Supabase project URL          |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | public runtime  | Supabase publishable/anon key |
| `SUPABASE_SERVICE_ROLE_KEY`     | server (secret) | Admin/server-side DB access   |
| `ADMIN_ACCESS_KEY`              | server (secret) | Admin login                   |

Recommended: `VITE_SUPABASE_PROJECT_ID` (MCP OAuth issuer; derived from the URL if missing),
`ADMIN_SESSION_SECRET`, and at least one AI key (`GROQ_API_KEY` and/or `OPENAI_API_KEY`).
Optional: `AI_GATEWAY_BASE_URL` + `AI_GATEWAY_API_KEY` (+ `AI_GATEWAY_MODEL`), `GEMINI_API_KEY`
(knowledge embeddings), `ELEVENLABS_API_KEY` / `ELEVENLABS_AGENT_ID` (voice), `GITHUB_TOKEN`,
`SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY` (server overrides), `VITE_CUSTOM_TTS_URL`,
`VITE_GITHUB_REPO`. Features degrade gracefully when optional keys are missing.

### AI providers

- **Chat / Akuthilfe / Admin-Copilot:** Groq (primary) → OpenAI → optional OpenAI-compatible gateway.
  The provider can be pinned in the admin panel (KI tab).
- **Text-to-speech (`/api/tts`):** ElevenLabs → OpenAI TTS → client falls back to the browser voice.
- **Embeddings (Marleen-Training):** Google Gemini `gemini-embedding-001` with 3072 dimensions
  (matches `ai_knowledge.embedding vector(3072)`).

### Supabase setup

- Apply the migrations in `supabase/migrations` to the new project (`supabase link` + `supabase db push`).
- MCP (`/mcp`) uses Supabase Auth as OAuth 2.1 server: enable the OAuth server in the Supabase
  dashboard, use asymmetric JWT signing keys (JWKS), and set the authorization/consent path to
  `https://<your-domain>/oauth/consent`.
- After migrating data (or switching the embedding model) re-embed the knowledge base:

  ```bash
  SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... GEMINI_API_KEY=... \
    node scripts/reembed-knowledge.mjs          # --dry-run / --only-stale available
  ```

See `SECURITY.md` for credential handling and vulnerability reporting guidance.

## Release notes

- Admin security hardening: fail-closed RBAC, Step-up-Authentifizierung, atomare Content-Snapshots und erweiterte Admin-E2E-/Security-Gates vor Production-Merge.
- Phase 3: controlled autonomous RaveSafe Ops cycle is merged to `main`. The cycle performs health check → diagnosis → low-risk fix → retest, with server-side risk revalidation and explicit approval for medium/high-risk changes.
