/**
 * Kostenlose Sprachausgabe über Google Gemini TTS (Free Tier, GEMINI_API_KEY).
 * Server-only. Liefert WAV; Modelle werden der Reihe nach probiert, Modelle
 * mit Tageslimit (429) werden pro Instanz eine Weile übersprungen.
 */

import { type Locale } from "@/lib/locale";

const API = "https://generativelanguage.googleapis.com/v1beta";

export const GEMINI_TTS_MODELS = [
  "gemini-3.8-flash-lite-tts",
  "gemini-3.8-flash-tts",
  "gemini-3.1-flash-tts-preview",
];
/** Warme, weibliche Stimme (passt zu Marleen). */
export const GEMINI_TTS_VOICE = "Aoede";

const cooldown = new Map<string, number>();

export function geminiKey(): string {
  return (process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY || "").trim();
}

/** Rohes PCM16 (mono) in einen WAV-Container packen. */
export function pcmToWav(pcm: Uint8Array, sampleRate = 24_000, channels = 1): Uint8Array {
  const header = new ArrayBuffer(44);
  const v = new DataView(header);
  const w = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF");
  v.setUint32(4, 36 + pcm.length, true);
  w(8, "WAVE");
  w(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, channels, true);
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * channels * 2, true);
  v.setUint16(32, channels * 2, true);
  v.setUint16(34, 16, true);
  w(36, "data");
  v.setUint32(40, pcm.length, true);
  const out = new Uint8Array(44 + pcm.length);
  out.set(new Uint8Array(header), 0);
  out.set(pcm, 44);
  return out;
}

function b64ToBytes(b64: string): Uint8Array {
  return Uint8Array.from(Buffer.from(b64, "base64"));
}

export async function geminiTts(
  text: string,
  opts: { timeoutMs?: number; language?: Locale } = {},
): Promise<{ audio: Uint8Array; model: string } | null> {
  const key = geminiKey();
  if (!key) return null;
  const now = Date.now();
  for (const model of GEMINI_TTS_MODELS) {
    if ((cooldown.get(model) ?? 0) > now) continue;
    try {
      const res = await fetch(`${API}/models/${model}:generateContent`, {
        method: "POST",
        headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
        body: JSON.stringify({
          // Nur der Text selbst — Stil-Anweisungen würden mit vorgelesen.
          contents: [{ parts: [{ text }] }],
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              languageCode: opts.language === "en" ? "en-US" : "de-DE",
              voiceConfig: { prebuiltVoiceConfig: { voiceName: GEMINI_TTS_VOICE } },
            },
          },
        }),
        signal: AbortSignal.timeout(opts.timeoutMs ?? 20_000),
      });
      if (!res.ok) {
        const body = await res.text().catch(() => "");
        console.warn(`[tts] gemini ${model} -> ${res.status} ${body.slice(0, 160)}`);
        if (res.status === 429) {
          cooldown.set(model, Date.now() + (/per.?day|PerDay/i.test(body) ? 30 : 1) * 60_000);
        }
        if (res.status === 401 || res.status === 403) return null;
        continue;
      }
      const json = (await res.json()) as {
        candidates?: {
          content?: { parts?: { inlineData?: { mimeType?: string; data?: string } }[] };
        }[];
      };
      const part = json.candidates?.[0]?.content?.parts?.find(
        (p) => p.inlineData?.data,
      )?.inlineData;
      if (!part?.data) continue;
      const bytes = b64ToBytes(part.data);
      const mime = (part.mimeType ?? "").toLowerCase();
      if (mime.includes("wav")) return { audio: bytes, model };
      const rate = Number(/rate=(\d+)/.exec(mime)?.[1]) || 24_000;
      return { audio: pcmToWav(bytes, rate), model };
    } catch (e) {
      console.warn(`[tts] gemini ${model} failed`, (e as Error)?.name ?? e);
    }
  }
  return null;
}
