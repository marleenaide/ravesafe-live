import { createFileRoute } from "@tanstack/react-router";
import { guardRequestPersistent } from "@/lib/apiGuard";
import { resolveOpenAiApiKey } from "@/lib/resolveAiKey.server";

// TTS-Kette für Marlene:
// 1. ElevenLabs (Sarah, eleven_multilingual_v2) – primär, wenn ELEVENLABS_API_KEY gesetzt
// 2. OpenAI TTS (gpt-4o-mini-tts, Stimme "shimmer" – warm, weiblich), wenn OPENAI_API_KEY gesetzt
// 3. 503 → Client-seitig fällt speak() auf die kostenlose Browser-Stimme zurück.
const OPENAI_TTS_URL = "https://api.openai.com/v1/audio/speech";
const OPENAI_TTS_MODEL = "gpt-4o-mini-tts";
const OPENAI_TTS_VOICE = "shimmer";
const EL_VOICE_ID = "EXAVITQu4vr4xnSDxMaL";
const EL_MODEL_ID = "eleven_multilingual_v2";

type Body = { text?: unknown };

function audioResponse(buf: ArrayBuffer): Response {
  return new Response(buf, {
    status: 200,
    headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" },
  });
}

async function tryOpenAi(clean: string): Promise<Response | null> {
  const key = await resolveOpenAiApiKey().catch(() => process.env.OPENAI_API_KEY?.trim() ?? "");
  if (!key) return null;
  try {
    const r = await fetch(OPENAI_TTS_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: OPENAI_TTS_MODEL,
        input: clean,
        voice: OPENAI_TTS_VOICE,
        response_format: "mp3",
        instructions:
          "Sprich Deutsch. Weibliche, warme, freundliche Stimme; offen, aber sachlich und ruhig. Normales Tempo.",
      }),
    });
    if (!r.ok) {
      console.warn("[TTS] OpenAI", r.status, await r.text().catch(() => ""));
      return null;
    }
    return audioResponse(await r.arrayBuffer());
  } catch (e) {
    console.warn("[TTS] OpenAI fetch failed", e);
    return null;
  }
}

async function tryElevenLabs(clean: string): Promise<Response | null> {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) return null;
  try {
    const r = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${EL_VOICE_ID}?output_format=mp3_44100_128`,
      {
        method: "POST",
        headers: { "xi-api-key": apiKey, "Content-Type": "application/json" },
        body: JSON.stringify({
          text: clean,
          model_id: EL_MODEL_ID,
          voice_settings: {
            stability: 0.45,
            similarity_boost: 0.8,
            style: 0.35,
            use_speaker_boost: true,
            speed: 1.0,
          },
        }),
      },
    );
    if (!r.ok) {
      console.warn("[TTS] ElevenLabs", r.status, await r.text().catch(() => ""));
      return null;
    }
    return audioResponse(await r.arrayBuffer());
  } catch (e) {
    console.warn("[TTS] ElevenLabs fetch failed", e);
    return null;
  }
}

export const Route = createFileRoute("/api/tts")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        // Der Live-Sprachmodus synthetisiert satzweise → höheres Limit nötig.
        const blocked = await guardRequestPersistent(request, {
          name: "tts",
          maxBytes: 24_000,
          limit: 60,
          windowMs: 60_000,
          dailyLimit: 300,
          globalDailyLimit: 5_000,
        });
        if (blocked) return blocked;

        const { text } = (await request.json()) as Body;
        if (typeof text !== "string" || !text.trim()) {
          return new Response("text required", { status: 400 });
        }
        // Harte Obergrenze pro Anfrage: kurze Sprech-Häppchen statt langer
        // Texte, damit die bezahlte Stimme nicht als Gratis-Dienst missbraucht
        // werden kann. Längere Eingaben werden abgewiesen, nicht gekürzt.
        const raw = text.replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, "").trim();
        // Übergroße Eingaben werden abgewiesen (Missbrauch), normale Antworten
        // werden nur auf eine vernünftige Sprechlänge gekürzt.
        if (raw.length > 5_000) {
          return new Response("text too long", { status: 413 });
        }
        const clean = raw.slice(0, 1_500);

        const viaElevenLabs = await tryElevenLabs(clean);
        if (viaElevenLabs) return viaElevenLabs;

        const viaOpenAi = await tryOpenAi(clean);
        if (viaOpenAi) return viaOpenAi;

        // 503 → Client fällt auf die kostenlose Browser-Stimme zurück
        return new Response("TTS unavailable", { status: 503 });
      },
    },
  },
});
