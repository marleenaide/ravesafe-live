import { createFileRoute } from "@tanstack/react-router";
import { guardRequestPersistent } from "@/lib/apiGuard";
import { normalizeLocale } from "@/lib/locale";
import { geminiTts } from "@/lib/geminiTts.server";

// Sprachausgabe für Marleen — ausschließlich kostenlos:
// 1. Google Gemini TTS (Free Tier, Stimme "Aoede"), wenn GEMINI_API_KEY gesetzt
// 2. 503 → der Client fällt auf die kostenlose Browser-Stimme zurück.

type Body = { text?: unknown; language?: unknown };

export const Route = createFileRoute("/api/tts")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        // Der Sprachmodus synthetisiert satzweise → höheres Limit nötig.
        const blocked = await guardRequestPersistent(request, {
          name: "tts",
          maxBytes: 24_000,
          limit: 60,
          windowMs: 60_000,
          dailyLimit: 300,
          globalDailyLimit: 5_000,
        });
        if (blocked) return blocked;

        const { text, language } = (await request.json().catch(() => ({}))) as Body;
        if (typeof text !== "string" || !text.trim()) {
          return new Response("text required", { status: 400 });
        }
        const raw = text.replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, "").trim();
        // Übergroße Eingaben werden abgewiesen (Missbrauch), normale Antworten
        // nur auf eine vernünftige Sprechlänge gekürzt.
        if (raw.length > 5_000) {
          return new Response("text too long", { status: 413 });
        }
        const clean = raw.slice(0, 1_500);

        const r = await geminiTts(clean, { language: normalizeLocale(language) });
        if (r) {
          return new Response(r.audio as unknown as BodyInit, {
            status: 200,
            headers: {
              "Content-Type": "audio/wav",
              "Cache-Control": "no-store",
              "X-TTS-Model": r.model,
            },
          });
        }
        // 503 → Client fällt auf die kostenlose Browser-Stimme zurück
        return new Response("TTS unavailable", { status: 503 });
      },
    },
  },
});
