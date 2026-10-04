/**
 * Satzweise Sprachausgabe für den Live-Sprachmodus.
 *
 * Statt auf die komplette Antwort zu warten, wird jeder fertige Satz sofort
 * an /api/tts geschickt (bis zu zwei parallel) und in Reihenfolge abgespielt.
 * Das senkt die Zeit bis zum ersten Ton drastisch (ChatGPT-Voice-Gefühl).
 */

import { getLocale, type Locale } from "@/lib/locale";
import { speak as browserSpeak, cancelSpeech } from "@/lib/tts";

type Job = { text: string; audio: Promise<Blob | null> };

async function fetchClip(
  text: string,
  signal: AbortSignal,
  language: Locale,
): Promise<Blob | null> {
  try {
    const res = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, language }),
      signal,
    });
    if (!res.ok) return null;
    return await res.blob();
  } catch {
    return null;
  }
}

export class SpeechQueue {
  private jobs: Job[] = [];
  private playing = false;
  private stopped = false;
  private controller = new AbortController();
  private audio: HTMLAudioElement | null = null;
  private idleResolvers: Array<() => void> = [];

  constructor(
    private readonly onSpeakingChange?: (speaking: boolean) => void,
    private readonly language: Locale = getLocale(),
  ) {}

  /** Neuen Satz einreihen — Synthese startet sofort im Hintergrund. */
  push(text: string) {
    const clean = text.trim();
    if (!clean || this.stopped) return;
    this.jobs.push({ text: clean, audio: fetchClip(clean, this.controller.signal, this.language) });
    void this.drain();
  }

  private settleIdle() {
    this.idleResolvers.splice(0).forEach((r) => r());
  }

  /** Wartet, bis alle eingereihten Sätze gesprochen wurden. */
  waitUntilDone(): Promise<void> {
    if (!this.playing && this.jobs.length === 0) return Promise.resolve();
    return new Promise((resolve) => this.idleResolvers.push(resolve));
  }

  private async drain() {
    if (this.playing || this.stopped) return;
    this.playing = true;
    this.onSpeakingChange?.(true);
    while (!this.stopped) {
      const job = this.jobs.shift();
      if (!job) break;
      const blob = await job.audio;
      if (this.stopped) break;
      if (blob && blob.size > 0) {
        await this.playBlob(blob);
      } else {
        // 503 o. ä. → kostenlose Browser-Stimme
        try {
          await browserSpeak(job.text, { provider: "browser", language: this.language });
        } catch {
          /* ignore */
        }
      }
    }
    this.playing = false;
    this.onSpeakingChange?.(false);
    this.settleIdle();
  }

  private playBlob(blob: Blob): Promise<void> {
    return new Promise((resolve) => {
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      this.audio = audio;
      const finish = () => {
        URL.revokeObjectURL(url);
        if (this.audio === audio) this.audio = null;
        resolve();
      };
      audio.onended = finish;
      audio.onerror = finish;
      audio.play().catch(finish);
    });
  }

  /** Sofort abbrechen (Barge-in oder Gesprächsende). */
  stop() {
    this.stopped = true;
    this.jobs = [];
    this.controller.abort();
    if (this.audio) {
      this.audio.pause();
      this.audio = null;
    }
    cancelSpeech();
    this.playing = false;
    this.onSpeakingChange?.(false);
    this.settleIdle();
  }

  get isStopped() {
    return this.stopped;
  }
}

/**
 * Zerlegt einen laufenden Text-Stream in sprechbare Häppchen.
 * Gibt fertige Segmente zurück und behält den Rest im Puffer.
 */
export class SentenceSplitter {
  private buffer = "";

  /** Mindestlänge des ersten Segments klein halten → schneller erster Ton. */
  private first = true;

  feed(delta: string): string[] {
    this.buffer += delta;
    const out: string[] = [];
    const minLen = this.first ? 12 : 45;
    for (;;) {
      const match = /[.!?…]|\n/.exec(this.buffer.slice(minLen));
      if (!match) break;
      const cut = minLen + match.index + match[0].length;
      const segment = this.buffer.slice(0, cut).trim();
      this.buffer = this.buffer.slice(cut);
      if (segment) {
        out.push(segment);
        this.first = false;
      }
    }
    return out;
  }

  flush(): string | null {
    const rest = this.buffer.trim();
    this.buffer = "";
    return rest || null;
  }
}

/** Markdown/Emoji-Reste entfernen, damit die Stimme nichts vorliest. */
export function speakable(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[#*`_>|]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
