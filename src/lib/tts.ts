/**
 * TTS-Abstraktionsschicht für Marleen.
 *
 * Ziele:
 * - kostenlose Standard-Lösung (Web Speech API, läuft lokal im Browser)
 * - swappable Backends (Gemini TTS über /api/tts heute, lokaler Open-Source-Server morgen)
 * - deutsche, weibliche, warm/freundlich klingende Default-Stimme
 */

import { getLocale, localize, type Locale } from "@/lib/locale";

export type TTSProviderId = "server" | "browser" | "elevenlabs" | "custom";

export interface TTSVoice {
  id: string;
  label: string;
  lang: string;
  gender?: "female" | "male" | "neutral";
}

const KEY_PROVIDER = "ravesave.tts.provider.v1";
const KEY_VOICE = "ravesave.tts.voice.v1";

const CUSTOM_TTS_URL =
  (typeof import.meta !== "undefined" && (import.meta as any).env?.VITE_CUSTOM_TTS_URL) || "";

let currentHttpAudio: HTMLAudioElement | null = null;

function stopHttpAudio() {
  if (!currentHttpAudio) return;
  try {
    currentHttpAudio.pause();
    currentHttpAudio.removeAttribute("src");
    currentHttpAudio.load();
  } catch {
    /* ignore */
  }
  currentHttpAudio = null;
}

export function getTTSProvider(): TTSProviderId {
  if (typeof window === "undefined") return "server";
  const v = window.localStorage.getItem(KEY_PROVIDER);
  if (v === "server" || v === "custom" || v === "browser") return v;
  return "server";
}

export function setTTSProvider(p: TTSProviderId) {
  try {
    window.localStorage.setItem(KEY_PROVIDER, p);
  } catch {
    /* ignore */
  }
}

export function getPreferredVoiceId(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(KEY_VOICE);
}

export function setPreferredVoiceId(id: string | null) {
  try {
    if (id) window.localStorage.setItem(KEY_VOICE, id);
    else window.localStorage.removeItem(KEY_VOICE);
  } catch {
    /* ignore */
  }
}

function waitForVoices(timeout = 800): Promise<SpeechSynthesisVoice[]> {
  return new Promise((resolve) => {
    const synth = window.speechSynthesis;
    const existing = synth.getVoices();
    if (existing.length) return resolve(existing);
    const t = setTimeout(() => resolve(synth.getVoices()), timeout);
    synth.addEventListener(
      "voiceschanged",
      () => {
        clearTimeout(t);
        resolve(synth.getVoices());
      },
      { once: true },
    );
  });
}

function pickVoice(voices: SpeechSynthesisVoice[], language: Locale): SpeechSynthesisVoice | null {
  const matching = voices.filter((v) => v.lang?.toLowerCase().startsWith(language));
  if (matching.length === 0) return null;

  const preferred =
    language === "en"
      ? [
          "Samantha",
          "Karen",
          "Moira",
          "Victoria",
          "Google UK English Female",
          "Microsoft Aria",
          "Microsoft Jenny",
        ]
      : ["Anna", "Petra", "Helena", "Marlene", "Katja", "Vicki", "Hedda", "Eva", "Google Deutsch"];
  for (const name of preferred) {
    const hit = matching.find((v) => v.name.toLowerCase().includes(name.toLowerCase()));
    if (hit) return hit;
  }
  const female = matching.find((v) => /a|e|ie/i.test(v.name.slice(-2)));
  return female ?? matching[0];
}

export async function listBrowserVoices(language: Locale = getLocale()): Promise<TTSVoice[]> {
  if (typeof window === "undefined" || !window.speechSynthesis) return [];
  const voices = await waitForVoices();
  return voices
    .filter((v) => v.lang?.toLowerCase().startsWith(language))
    .map((v) => ({
      id: `browser:${v.voiceURI}`,
      label: `${v.name} (${v.lang})`,
      lang: v.lang,
    }));
}

async function speakBrowser(
  text: string,
  voiceId?: string | null,
  language: Locale = getLocale(),
): Promise<void> {
  if (typeof window === "undefined" || !window.speechSynthesis) {
    throw new Error(
      localize("SpeechSynthesis nicht verfügbar", "Speech synthesis is unavailable", language),
    );
  }
  const synth = window.speechSynthesis;
  synth.cancel();
  const voices = await waitForVoices();
  let chosen: SpeechSynthesisVoice | null = null;
  if (voiceId?.startsWith("browser:")) {
    const uri = voiceId.slice("browser:".length);
    chosen =
      voices.find((v) => v.voiceURI === uri && v.lang.toLowerCase().startsWith(language)) ?? null;
  }
  if (!chosen) chosen = pickVoice(voices, language);

  return new Promise<void>((resolve, reject) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = chosen?.lang || (language === "en" ? "en-US" : "de-DE");
    if (chosen) u.voice = chosen;
    u.rate = 1.05;
    u.pitch = 1.05;
    u.volume = 1;
    u.onend = () => resolve();
    u.onerror = (e) =>
      reject(new Error(e.error || localize("TTS-Fehler", "Speech synthesis failed", language)));
    synth.speak(u);
  });
}

async function speakHttp(
  url: string,
  text: string,
  signal?: AbortSignal,
  language: Locale = getLocale(),
): Promise<void> {
  stopHttpAudio();
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, language }),
    signal,
  });
  if (!res.ok) throw new Error(`TTS-Server ${res.status}`);
  const blob = await res.blob();
  const audioUrl = URL.createObjectURL(blob);
  const audio = new Audio();
  audio.preload = "auto";
  audio.src = audioUrl;
  currentHttpAudio = audio;
  await new Promise<void>((resolve, reject) => {
    const done = () => {
      URL.revokeObjectURL(audioUrl);
      if (currentHttpAudio === audio) currentHttpAudio = null;
      resolve();
    };
    audio.onended = done;
    audio.onerror = () => {
      URL.revokeObjectURL(audioUrl);
      if (currentHttpAudio === audio) currentHttpAudio = null;
      reject(
        new Error(localize("Audio-Wiedergabe fehlgeschlagen", "Audio playback failed", language)),
      );
    };
    if (signal) {
      const onAbort = () => {
        stopHttpAudio();
        URL.revokeObjectURL(audioUrl);
        resolve();
      };
      if (signal.aborted) {
        onAbort();
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }
    audio.play().catch(reject);
  });
}

export interface SpeakOptions {
  language?: Locale;
  provider?: TTSProviderId;
  voiceId?: string | null;
  signal?: AbortSignal;
}

let serverTtsCooldownUntil = 0;

export async function speak(text: string, opts: SpeakOptions = {}): Promise<void> {
  const clean = text.trim();
  if (!clean) return;
  const language = opts.language ?? getLocale();
  const provider = opts.provider ?? getTTSProvider();
  const voiceId = opts.voiceId ?? getPreferredVoiceId();

  try {
    if (provider === "server" || provider === "elevenlabs") {
      if (Date.now() < serverTtsCooldownUntil) return await speakBrowser(clean, voiceId, language);
      try {
        return await speakHttp("/api/tts", clean, opts.signal, language);
      } catch (e) {
        if ((e as Error)?.name !== "AbortError") serverTtsCooldownUntil = Date.now() + 60_000;
        throw e;
      }
    }
    if (provider === "custom") {
      if (!CUSTOM_TTS_URL) throw new Error("VITE_CUSTOM_TTS_URL nicht gesetzt");
      return await speakHttp(CUSTOM_TTS_URL, clean, opts.signal, language);
    }
    return await speakBrowser(clean, voiceId, language);
  } catch (e) {
    if (provider !== "browser") {
      console.warn("[tts] fallback to browser TTS:", e);
      return speakBrowser(clean, voiceId, language);
    }
    throw e;
  }
}

export function cancelSpeech() {
  stopHttpAudio();
  try {
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  } catch {
    /* ignore */
  }
}

export const TTS_PROVIDER_LABEL: Record<TTSProviderId, string> = {
  server: "Marleen-Stimme (natürlich, online – empfohlen)",
  browser: "Browser-Stimme (kostenlos, lokal)",
  elevenlabs: "Marleen-Stimme (online)",
  custom: "Eigener Server",
};

export function getTTSProviderLabel(provider: TTSProviderId): string {
  const english: Record<TTSProviderId, string> = {
    server: "Marleen voice (natural, online – recommended)",
    browser: "Browser voice (free, local)",
    elevenlabs: "Marleen voice (online)",
    custom: "Custom server",
  };
  return localize(TTS_PROVIDER_LABEL[provider], english[provider]);
}
