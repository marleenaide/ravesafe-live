# syntax=docker/dockerfile:1

FROM oven/bun:1.4.2-alpine AS deps
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

FROM oven/bun:1.4.2-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Public client configuration only. Railway/Render expose these as Docker
# build arguments. Never add server-side secrets to this stage.
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_PUBLISHABLE_KEY
ARG VITE_SUPABASE_PROJECT_ID
ARG VITE_CUSTOM_TTS_URL
ARG VITE_GITHUB_REPO
ARG VITE_ENABLE_VERCEL_ANALYTICS=false

ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL \
    VITE_SUPABASE_PUBLISHABLE_KEY=$VITE_SUPABASE_PUBLISHABLE_KEY \
    VITE_SUPABASE_PROJECT_ID=$VITE_SUPABASE_PROJECT_ID \
    VITE_CUSTOM_TTS_URL=$VITE_CUSTOM_TTS_URL \
    VITE_GITHUB_REPO=$VITE_GITHUB_REPO \
    VITE_ENABLE_VERCEL_ANALYTICS=$VITE_ENABLE_VERCEL_ANALYTICS \
    NITRO_PRESET=node_server

RUN bun run build:portable

FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    NITRO_HOST=0.0.0.0 \
    PORT=3000

COPY --from=builder --chown=node:node /app/.output ./.output

USER node
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]
