# RaveSafe Production Reliability

## AI reliability

RaveSafe Ops treats provider diversity as a reliability boundary.

- The complete prompt is budgeted before provider dispatch.
- The tool-enabled Ops path uses a conservative 8,000-character input budget and 900 output tokens.
- The latest user request is retained preferentially over old history.
- A 429 response cools down the affected provider so an independent provider can be tried immediately.
- HTTP 413 triggers one controlled request shrink before the next provider attempt.
- Provider latency, token usage and failures are emitted as structured Vercel runtime log events.

The character budget is intentionally conservative because provider token accounting is not identical to JavaScript character counts.

## Production smoke test

Run:

`bun run test:production`

Override the target with:

`RAVESAFE_SMOKE_URL=https://preview.example.com bun run test:production`

The smoke suite is deliberately read-only. It checks public critical routes and the admin surface without storing or exposing credentials. Critical routes also assert expected content (for example 112 on /notfall), while /admin verifies noindex and core security headers so a generic 200 page cannot silently pass as healthy.

## Authenticated admin E2E

Authenticated admin E2E coverage must use a dedicated test credential and a real browser runner. It should cover:

1. login and logout
2. pages/feature flags
3. text/content read + edit + revert
4. substances and mixing rules read + edit + revert
5. blog create/edit/publish/unpublish/delete
6. AI settings read/test/save/reset
7. device-link create/list/revoke/delete
8. RaveSafe Ops plan -> proposal -> approval -> apply -> history -> revert
9. AutoFix diagnose -> fix proposal -> approval -> retest
10. statistics/session/user views
11. MCP OAuth discovery and rejected/accepted bearer requests

No production test backdoor is added to enable this suite. Device links or personal admin credentials must never be committed to CI. The repository now includes a Playwright browser workflow. Public and authenticated checks run together against loopback. The fixture creates three-minute device grants in memory; no CI login secret is required.

## Operations telemetry

The Admin Control Center can optionally query Vercel from the server when `VERCEL_API_TOKEN` or `VERCEL_TOKEN` is configured. The token is never returned to the client. The read-only panel exposes sanitized deployment history, READY rollback candidates and aggregated runtime signals. Structured `ai_completion` / provider-failure log events are used for token, latency and failure counts; no prompt content or API key is exposed.

If the Vercel token is absent or the API is unavailable, the panel degrades to an explicit “telemetry not connected” state and does not block the rest of the admin.

## Rollback

Content/design/AI-setting changes use the existing `admin_change_log` and server-side revert ordering. Code changes are isolated in Git branches and should be promoted only after CI and production verification. Production rollback should use the last known-good Vercel deployment rather than modifying production data to compensate for a code regression.

## Security

Admin device links now expire by default after 30 days. The admin route also sends a no-referrer policy so credential-like query parameters are less likely to be propagated through referrer headers.

The MCP endpoint remains bearer-token protected with JWT signature, issuer, audience, subject, algorithm and expiry validation. MCP responses are non-cacheable.
