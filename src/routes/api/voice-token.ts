import { createFileRoute } from "@tanstack/react-router";
import { guardRequestPersistent } from "@/lib/apiGuard";
import { normalizeLanguage } from "@/lib/language";

/**
 * Kurzlebiges Gemini-Live-Token für den Echtzeit-Sprachmodus (kostenlos).
 * Body (optional): { attempt: 0 | 1 | 2 } → nächstes Live-Modell der Kette.
 * 503 → Client nutzt den Push-to-Talk-Fallback (/api/stt + /api/chat + /api/tts).
 */
export const Route = createFileRoute("/api/voice-token")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        const blocked = await guardRequestPersistent(request, {
          name: "voice-token",
          maxBytes: 4_096,
          limit: 8,
          windowMs: 60_000,
          dailyLimit: 60,
          globalDailyLimit: 1_500,
        });
        if (blocked) return blocked;
        const body = (await request.json().catch(() => ({}))) as {
          attempt?: unknown;
          language?: unknown;
        };
        const attempt = Number.isInteger(body.attempt) ? Number(body.attempt) : 0;
        try {
          const { createLiveToken, GEMINI_LIVE_MODELS } = await import("@/lib/marleenVoice.server");
          if (attempt >= GEMINI_LIVE_MODELS.length) {
            return Response.json({ error: "no more live models" }, { status: 503 });
          }
          const t = await createLiveToken(attempt, normalizeLanguage(body.language));
          if (!t) return Response.json({ error: "Voice not configured" }, { status: 503 });
          return Response.json(
            { token: t.token, model: t.model, expiresAt: t.expiresAt, provider: "gemini-live" },
            { headers: { "Cache-Control": "no-store" } },
          );
        } catch (e) {
          console.error("[voice-token] gemini", (e as Error)?.message?.slice(0, 200));
          return Response.json({ error: "Voice token unavailable" }, { status: 503 });
        }
      },
    },
  },
});
