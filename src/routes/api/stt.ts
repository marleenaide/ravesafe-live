import { createFileRoute } from "@tanstack/react-router";
import { guardRequestPersistent } from "@/lib/apiGuard";
import { resolveGroqApiKey } from "@/lib/resolveAiKey.server";
import { GROQ_BASE_URL } from "@/lib/groq-provider";
import { geminiKey } from "@/lib/geminiTts.server";
import { normalizeLanguage, type ResponseLanguage } from "@/lib/language";

/**
 * Spracherkennung für den Push-to-Talk-Modus (kostenlos):
 * 1. Groq Whisper (whisper-large-v3-turbo, Free Tier)
 * 2. Fallback: Google Gemini (Free Tier) mit Audio-Eingabe
 * Body: rohe Audiodaten (audio/webm, audio/ogg, audio/mp4, audio/wav …), max. 4 MB.
 * Antwort: { text }. Audio wird nicht gespeichert.
 */
const MAX_BYTES = 4_000_000;
const WHISPER_MODEL = "whisper-large-v3-turbo";
const GEMINI_STT_MODELS = ["gemini-3.5-flash-lite", "gemini-flash-lite-latest"];

function extFor(mime: string): string {
  if (mime.includes("webm")) return "webm";
  if (mime.includes("ogg")) return "ogg";
  if (mime.includes("mp4") || mime.includes("m4a") || mime.includes("aac")) return "m4a";
  if (mime.includes("mpeg") || mime.includes("mp3")) return "mp3";
  if (mime.includes("wav")) return "wav";
  return "webm";
}

async function viaGroq(
  audio: ArrayBuffer,
  mime: string,
  language: ResponseLanguage,
): Promise<string | null> {
  const key = await resolveGroqApiKey();
  if (!key) return null;
  try {
    const form = new FormData();
    form.append("file", new Blob([audio], { type: mime }), `audio.${extFor(mime)}`);
    form.append("model", WHISPER_MODEL);
    form.append("language", language);
    form.append("response_format", "json");
    form.append("temperature", "0");
    const res = await fetch(`${GROQ_BASE_URL}/audio/transcriptions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}` },
      body: form,
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) {
      console.warn("[stt] groq", res.status, (await res.text().catch(() => "")).slice(0, 160));
      return null;
    }
    const json = (await res.json()) as { text?: string };
    return (json.text ?? "").trim();
  } catch (e) {
    console.warn("[stt] groq failed", (e as Error)?.name ?? e);
    return null;
  }
}

async function viaGemini(
  audio: ArrayBuffer,
  mime: string,
  language: ResponseLanguage,
): Promise<string | null> {
  const key = geminiKey();
  if (!key) return null;
  const data = Buffer.from(audio).toString("base64");
  for (const model of GEMINI_STT_MODELS) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text:
                      language === "en"
                        ? "Transcribe this primarily English audio exactly as spoken. Return only the spoken words without commentary. Do not translate speech in other languages. If nothing intelligible is spoken, return nothing."
                        : "Transkribiere diese überwiegend deutsche Sprachaufnahme wortgetreu. Gib nur den gesprochenen Text aus, ohne Kommentar. Andere Sprachen nicht übersetzen. Wenn nichts Verständliches gesagt wird, gib nichts aus.",
                  },
                  { inlineData: { mimeType: mime.split(";")[0] || "audio/webm", data } },
                ],
              },
            ],
            generationConfig: { temperature: 0, maxOutputTokens: 400 },
          }),
          signal: AbortSignal.timeout(20_000),
        },
      );
      if (!res.ok) {
        console.warn("[stt] gemini", model, res.status);
        continue;
      }
      const json = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      return (json.candidates?.[0]?.content?.parts ?? [])
        .map((p) => p.text ?? "")
        .join("")
        .trim();
    } catch (e) {
      console.warn("[stt] gemini failed", (e as Error)?.name ?? e);
    }
  }
  return null;
}

export const Route = createFileRoute("/api/stt")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        const blocked = await guardRequestPersistent(request, {
          name: "stt",
          maxBytes: MAX_BYTES,
          limit: 20,
          windowMs: 60_000,
          dailyLimit: 300,
          globalDailyLimit: 5_000,
        });
        if (blocked) return blocked;
        const language = normalizeLanguage(
          new URL(request.url).searchParams.get("language") ??
            request.headers.get("x-ravesafe-language"),
        );
        const mime = (request.headers.get("content-type") || "audio/webm").toLowerCase();
        if (!mime.startsWith("audio/") && !mime.startsWith("video/webm")) {
          return Response.json({ error: "audio required" }, { status: 415 });
        }
        const audio = await request.arrayBuffer();
        if (audio.byteLength < 200) return Response.json({ error: "empty" }, { status: 400 });
        if (audio.byteLength > MAX_BYTES) {
          return Response.json({ error: "too large" }, { status: 413 });
        }
        const text =
          (await viaGroq(audio, mime, language)) ?? (await viaGemini(audio, mime, language));
        if (text === null) {
          return Response.json(
            {
              error:
                language === "en"
                  ? "Speech recognition unavailable"
                  : "Spracherkennung nicht verfügbar",
            },
            { status: 503 },
          );
        }
        return Response.json(
          { text: text.slice(0, 2000) },
          { headers: { "Cache-Control": "no-store" } },
        );
      },
    },
  },
});
