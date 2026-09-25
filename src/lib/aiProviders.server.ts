/**
 * Zentrale Anbieter-/Modell-Kaskade für Marleen (öffentlicher Chat, Akut-Coach)
 * und Marleen Studio (Admin). Server-only — Schlüssel verlassen nie den Server.
 *
 * Reihenfolge bei provider = "auto" | "groq":
 *   Groq-Wunschmodell -> weitere verfügbare Groq-Modelle (jedes Modell hat ein
 *   eigenes Token-pro-Minute-Kontingent) -> Google Gemini Free Tier (mehrere
 *   Modelle, über den OpenAI-kompatiblen Endpunkt). Ausschließlich kostenlose
 *   Anbieter; OpenAI wird nie verwendet. Jeder Versuch hat ein kurzes Timeout; bei 429/413/5xx,
 *   "model not found", Timeouts oder leeren Antworten geht es sofort weiter.
 */
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import type {
  LanguageModelV3,
  LanguageModelV3CallOptions,
  LanguageModelV3StreamPart,
  LanguageModelV3StreamResult,
} from "@ai-sdk/provider";
import { loadAiSettings } from "@/lib/aiSettings.server";
import type { AiSettings } from "@/lib/aiSettings";
import { resolveGroqApiKey } from "@/lib/resolveAiKey.server";
import { GROQ_BASE_URL } from "@/lib/groq-provider";
import { getAiGatewayConfig } from "@/lib/ai-gateway";

export type ProviderName = "groq" | "openai" | "gateway";

export type ProviderAttempt = {
  provider: ProviderName;
  baseURL: string;
  apiKey: string;
  model: string;
  /** Zusätzliche, modellspezifische Body-Felder (z. B. reasoning_effort). */
  extra: Record<string, unknown>;
};

/* ------------------------------------------------------------ Groq-Modelle */

/**
 * Bevorzugte Groq-Chatmodelle in Fallback-Reihenfolge. Nicht (mehr) verfügbare
 * Modelle werden anhand von GET /models automatisch übersprungen.
 */
export const GROQ_MODEL_PREFERENCE = [
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b",
  "qwen/qwen3.8-27b",
  "qwen/qwen3-32b",
  "llama-3.3-70b-versatile",
  "meta-llama/llama-4-scout-17b-16e-instruct",
  "moonshotai/kimi-k2-instruct-0905",
  "llama-3.1-8b-instant",
];

/** Keine Chat-Modelle (Audio, Guard-/Safety-Klassifizierer, Agenten, Mini-Kontext). */
const NON_CHAT = /whisper|orpheus|tts|guard|safeguard|compound|allam|playai/i;

export const MAX_GROQ_MODELS = 4;
const GROQ_MODELS_TTL_OK = 5 * 60_000;
const GROQ_MODELS_TTL_FAIL = 30_000;

type GroqModelsState = {
  at: number;
  key: string;
  /** ok = Liste geladen; invalid = Key abgelehnt (401/403); unknown = Netz/5xx. */
  status: "ok" | "invalid" | "unknown";
  ids: string[];
};
let groqModelsCache: GroqModelsState | null = null;

export async function loadGroqModels(apiKey: string): Promise<GroqModelsState> {
  const c = groqModelsCache;
  if (c && c.key === apiKey) {
    const ttl = c.status === "ok" ? GROQ_MODELS_TTL_OK : GROQ_MODELS_TTL_FAIL;
    if (Date.now() - c.at < ttl) return c;
  }
  let status: GroqModelsState["status"] = "unknown";
  let ids: string[] = [];
  try {
    const res = await fetch(`${GROQ_BASE_URL}/models`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(4000),
    });
    if (res.ok) {
      const json = (await res.json()) as { data?: { id?: string; active?: boolean }[] };
      ids = (json.data ?? []).filter((m) => m.id && m.active !== false).map((m) => m.id as string);
      status = "ok";
    } else if (res.status === 401 || res.status === 403) {
      status = "invalid";
    }
  } catch {
    status = "unknown";
  }
  groqModelsCache = { at: Date.now(), key: apiKey, status, ids };
  return groqModelsCache;
}

/** Wunschmodell zuerst, dann die Präferenzliste — nur tatsächlich verfügbare Modelle. */
export function groqModelChain(preferred: string, state: GroqModelsState | null): string[] {
  const wanted = [preferred, ...GROQ_MODEL_PREFERENCE].filter(Boolean);
  let chain: string[];
  if (state?.status === "ok" && state.ids.length > 0) {
    const avail = new Set(state.ids);
    const extras = state.ids.filter((id) => !NON_CHAT.test(id)).sort();
    chain = [...wanted, ...extras].filter((id) => avail.has(id) && !NON_CHAT.test(id));
  } else {
    // Liste gerade nicht abrufbar: trotzdem versuchen (404 -> nächstes Modell).
    chain = wanted.filter((id) => !NON_CHAT.test(id));
  }
  return [...new Set(chain)].slice(0, MAX_GROQ_MODELS);
}

/** Modellspezifische Parameter, die Tokens (TPM) und Latenz sparen. */
export function groqExtras(model: string): Record<string, unknown> {
  if (model.startsWith("openai/gpt-oss")) {
    return { reasoning_effort: "low", include_reasoning: false };
  }
  if (/qwen3/i.test(model)) return { reasoning_format: "hidden" };
  return {};
}

/* ------------------------------------------------------------- Kaskade */

export async function buildProviderChain(settingsIn?: AiSettings): Promise<ProviderAttempt[]> {
  const settings = settingsIn ?? (await loadAiSettings());
  // Nur kostenlose Anbieter: OpenAI (kostenpflichtig) ist bewusst nie Teil
  // der Kaskade — ein Alt-Wert provider = "openai" verhält sich wie "auto".
  const p = settings.provider === "openai" ? "auto" : settings.provider;
  const groqKey = await resolveGroqApiKey();
  const gateway = getAiGatewayConfig();
  const out: ProviderAttempt[] = [];

  if ((p === "auto" || p === "groq") && groqKey) {
    const state = await loadGroqModels(groqKey);
    if (state.status !== "invalid") {
      for (const model of groqModelChain(settings.model, state)) {
        out.push({
          provider: "groq",
          baseURL: GROQ_BASE_URL,
          apiKey: groqKey,
          model,
          extra: groqExtras(model),
        });
      }
    }
  }
  // Kostenloser Gemini-Fallback (bzw. eigener Gateway) — immer angehängt,
  // damit Marleen auch bei Groq-Ausfall/Limit antwortet.
  if (gateway) {
    // Im Admin gewähltes Gemini-Fallbackmodell zuerst, dann die Standardkette.
    const preferred =
      gateway.isGemini && settings.fallback_model?.startsWith("gemini-")
        ? [settings.fallback_model]
        : [];
    const models = [...new Set([...preferred, ...gateway.models])].slice(0, 4);
    if (models.length === 0 && settings.fallback_model) models.push(settings.fallback_model);
    for (const model of models) {
      out.push({
        provider: "gateway",
        baseURL: gateway.baseURL,
        apiKey: gateway.apiKey,
        model,
        extra: {},
      });
    }
  }
  // Fester Anbieter zuerst.
  if (p === "gateway") {
    out.sort((a, b) => Number(b.provider === p) - Number(a.provider === p));
  }
  return out;
}

/** Freundliche Offline-Antwort, wenn wirklich kein Anbieter antwortet. */
export const OFFLINE_REPLY_DE =
  "Ich bin gerade leider überlastet und kann dir in diesem Moment nicht antworten — bitte versuch es in einer Minute noch einmal. 💜\n\n" +
  "In der Zwischenzeit findest du alle Infos zu Substanzen, Mischkonsum und Safer Use weiterhin in der App (z. B. unter **Wissen** und **Mix-Check**).\n\n" +
  "**Bei akuter Gefahr (Atemnot, Bewusstlosigkeit, Krampfanfall, Überhitzung, Brustschmerz): sofort 112 anrufen.**";

/* ------------------------------------------------ Nicht-streamende Aufrufe */

export type ChatCompletionResult = {
  json: {
    choices?: {
      message?: { content?: string | null; tool_calls?: unknown[] };
      finish_reason?: string;
    }[];
  };
  provider: ProviderName;
  model: string;
};

export class AllProvidersFailedError extends Error {
  constructor(
    message: string,
    readonly detail: { provider: string; status?: number; attempts: number; tried: string[] },
  ) {
    super(message);
    this.name = "AllProvidersFailedError";
  }
}

function statusMessage(status: number | undefined): string {
  if (status === 429) return "Zu viele Anfragen an den KI-Anbieter — bitte kurz warten.";
  if (status === 413) return "Die Anfrage ist für das Minutenlimit des KI-Anbieters zu groß.";
  if (status === 402) return "Das KI-Guthaben des Anbieters ist aufgebraucht.";
  if (status === 401 || status === 403) return "Der KI-Schlüssel wird abgelehnt.";
  if (status) return `Der KI-Anbieter antwortet nicht (Status ${status}).`;
  return "Der KI-Anbieter ist momentan nicht erreichbar.";
}

/**
 * OpenAI-kompatibler /chat/completions-Aufruf mit Kaskade über alle Versuche.
 * `body` enthält alles außer `model` (messages, tools, temperature, ...).
 * `accept` kann eine Antwort verwerfen (z. B. leer) -> nächster Versuch.
 */
export async function chatCompletionWithFallback(
  body: Record<string, unknown>,
  opts: {
    attempts?: ProviderAttempt[];
    timeoutMs?: number;
    accept?: (json: ChatCompletionResult["json"]) => boolean;
    /** Wird bei 413 (zu groß) aufgerufen und liefert einen kleineren Body. */
    shrink?: (body: Record<string, unknown>) => Record<string, unknown> | null;
    tag?: string;
  } = {},
): Promise<ChatCompletionResult> {
  const attempts = opts.attempts ?? (await buildProviderChain());
  const tried: string[] = [];
  if (attempts.length === 0) {
    throw new AllProvidersFailedError("Kein KI-Anbieter verfügbar.", {
      provider: "keiner",
      attempts: 0,
      tried,
    });
  }
  let lastStatus: number | undefined;
  let lastProvider: string = attempts[0].provider;
  let lastMessage = "";
  const deadProviders = new Set<string>();
  let current = body;
  const started = Date.now();

  for (let pass = 0; pass < 2; pass++) {
    let rateLimitedOnly = true;
    let waitMs: number | null = null;
    let dailyCount = 0;
    let tries = 0;
    for (const a of usableAttempts(attempts)) {
      tries++;
      if (deadProviders.has(a.provider)) continue;
      lastProvider = a.provider;
      tried.push(`${a.provider}:${a.model}`);
      try {
        const res = await fetch(`${a.baseURL}/chat/completions`, {
          method: "POST",
          headers: { Authorization: `Bearer ${a.apiKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({ ...current, model: a.model, ...a.extra }),
          signal: AbortSignal.timeout(opts.timeoutMs ?? 25_000),
        });
        if (!res.ok) {
          lastStatus = res.status;
          lastMessage = statusMessage(res.status);
          const text = await res.text().catch(() => "");
          console.warn(
            `[ai${opts.tag ? `:${opts.tag}` : ""}] ${a.provider}:${a.model} -> ${res.status} ${text.slice(0, 200)}`,
          );
          if (res.status === 401 || res.status === 403) deadProviders.add(a.provider);
          if (res.status === 429) {
            const w = retryAfterMs(res.headers);
            if (noteCooldown(a, w, text)) dailyCount++;
            else if (w != null) waitMs = waitMs == null ? w : Math.min(waitMs, w);
          } else rateLimitedOnly = false;
          if (res.status === 413 && opts.shrink) {
            const smaller = opts.shrink(current);
            if (smaller) current = smaller;
          }
          continue;
        }
        const json = (await res.json()) as ChatCompletionResult["json"];
        if (opts.accept && !opts.accept(json)) {
          rateLimitedOnly = false;
          lastMessage = "Der KI-Anbieter hat eine leere Antwort geliefert.";
          console.warn(`[ai${opts.tag ? `:${opts.tag}` : ""}] ${a.provider}:${a.model} -> empty`);
          continue;
        }
        return { json, provider: a.provider, model: a.model };
      } catch (e) {
        lastStatus = undefined;
        lastMessage =
          (e as { name?: string })?.name === "TimeoutError"
            ? "Der KI-Anbieter hat zu lange gebraucht."
            : statusMessage(undefined);
        rateLimitedOnly = false;
        console.warn(
          `[ai${opts.tag ? `:${opts.tag}` : ""}] ${a.provider}:${a.model} -> ${lastMessage}`,
        );
      }
    }
    // Alle Modelle nur kurz am Minutenlimit: einmal kurz warten und erneut versuchen.
    const wait = Math.min(SECOND_PASS_MAX_MS, Math.max(SECOND_PASS_MIN_MS, waitMs ?? 4000));
    if (dailyCount >= tries) break; // nur Tageslimits: Warten hilft nicht
    if (pass > 0 || !rateLimitedOnly || Date.now() - started + wait > (opts.timeoutMs ?? 25_000))
      break;
    console.warn(`[ai${opts.tag ? `:${opts.tag}` : ""}] all rate-limited, retrying in ${wait} ms`);
    await sleep(wait);
  }
  throw new AllProvidersFailedError(lastMessage || statusMessage(lastStatus), {
    provider: lastProvider,
    status: lastStatus,
    attempts: attempts.length,
    tried,
  });
}

/* ------------------------------------------------ Streaming (AI SDK) */

/** Wartezeit aus Retry-After / x-ratelimit-reset-tokens (ms), falls vorhanden. */
function retryAfterMs(headers: Record<string, string> | Headers | undefined | null): number | null {
  if (!headers) return null;
  const get = (k: string) =>
    headers instanceof Headers ? headers.get(k) : (headers[k] ?? headers[k.toLowerCase()]);
  const ra = Number(get("retry-after"));
  if (Number.isFinite(ra) && ra > 0) return ra * 1000;
  const reset = get("x-ratelimit-reset-tokens");
  if (reset) {
    // Formate wie "2.114s", "907ms", "1m3.5s"
    let ms = 0;
    for (const [, n, u] of reset.matchAll(/([\d.]+)(ms|s|m)/g)) {
      ms += Number(n) * (u === "ms" ? 1 : u === "s" ? 1000 : 60_000);
    }
    if (ms > 0) return ms;
  }
  return null;
}

/**
 * Modelle mit langer Sperre (z. B. Tageslimit erreicht, Retry-After > 10 s)
 * werden pro Server-Instanz für diese Dauer übersprungen — außer es gibt
 * gar nichts anderes mehr.
 */
const cooldownUntil = new Map<string, number>();
const attemptKey = (a: ProviderAttempt) => `${a.provider}:${a.model}`;
/** Tages-/Kontingentlimit (nicht das Minutenlimit) laut Fehlermeldung des Anbieters. */
function isDailyLimit(body: unknown): boolean {
  return typeof body === "string" && /per day|\(TPD\)|\(RPD\)|daily/i.test(body);
}
function noteCooldown(a: ProviderAttempt, ms: number | null, body: unknown): boolean {
  if (!isDailyLimit(body)) return false;
  cooldownUntil.set(attemptKey(a), Date.now() + Math.min(Math.max(ms ?? 0, 60_000), 30 * 60_000));
  return true;
}
function usableAttempts(attempts: ProviderAttempt[]): ProviderAttempt[] {
  const now = Date.now();
  const ok = attempts.filter((a) => (cooldownUntil.get(attemptKey(a)) ?? 0) <= now);
  return ok.length > 0 ? ok : attempts;
}

/** Zweiter Durchlauf nur, wenn alles "nur" am Minutenlimit hing. */
const SECOND_PASS_MIN_MS = 1500;
const SECOND_PASS_MAX_MS = 8000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function statusOf(e: unknown): number | undefined {
  const s = (e as { statusCode?: unknown })?.statusCode;
  return typeof s === "number" ? s : undefined;
}

function syntheticTextStream(text: string): ReadableStream<LanguageModelV3StreamPart> {
  const id = "offline";
  const parts: LanguageModelV3StreamPart[] = [
    { type: "stream-start", warnings: [] },
    { type: "text-start", id },
    { type: "text-delta", id, delta: text },
    { type: "text-end", id },
    {
      type: "finish",
      finishReason: { unified: "other", raw: "all-providers-failed" },
      usage: {
        inputTokens: { total: 0, noCache: 0, cacheRead: 0, cacheWrite: 0 },
        outputTokens: { total: 0, text: 0, reasoning: 0 },
      },
    } as LanguageModelV3StreamPart,
  ];
  return new ReadableStream({
    start(controller) {
      for (const p of parts) controller.enqueue(p);
      controller.close();
    },
  });
}

const COMMIT_TYPES = new Set([
  "text-delta",
  "reasoning-delta",
  "tool-input-start",
  "tool-call",
  "file",
  "source",
]);

/**
 * AI-SDK-Sprachmodell, das intern die Kaskade abarbeitet. Ein Versuch gilt als
 * erfolgreich, sobald der erste Inhalt (Text/Tool) ankommt; Fehler, Timeouts
 * oder leere Antworten davor führen zum nächsten Modell. Schlagen alle fehl,
 * wird `offlineText` als normale Antwort gestreamt (nie leer, nie Crash).
 */
export function createFallbackModel(
  attempts: ProviderAttempt[],
  opts: { firstTokenTimeoutMs?: number; offlineText?: string; tag?: string } = {},
): LanguageModelV3 & { lastUsed: () => string } {
  let used = "none";
  const firstTimeout = opts.firstTokenTimeoutMs ?? 15_000;
  const tag = opts.tag ?? "chat";

  const modelFor = (a: ProviderAttempt) =>
    createOpenAICompatible({
      name: a.provider,
      baseURL: a.baseURL,
      headers: { Authorization: `Bearer ${a.apiKey}` },
      includeUsage: true,
      transformRequestBody: (args) => ({ ...args, ...a.extra }),
    })(a.model);

  const model: LanguageModelV3 & { lastUsed: () => string } = {
    specificationVersion: "v3",
    provider: "marleen-fallback",
    modelId: attempts.map((a) => a.model).join("|") || "offline",
    supportedUrls: {},
    lastUsed: () => used,

    async doGenerate(options: LanguageModelV3CallOptions) {
      let lastErr: unknown = new Error("Kein KI-Anbieter verfügbar.");
      for (const a of usableAttempts(attempts)) {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), firstTimeout + 20_000);
        const onAbort = () => ctrl.abort();
        options.abortSignal?.addEventListener("abort", onAbort);
        try {
          const r = await modelFor(a).doGenerate({ ...options, abortSignal: ctrl.signal });
          used = `${a.provider}:${a.model}`;
          return r;
        } catch (e) {
          lastErr = e;
          console.warn(
            `[ai:${tag}] ${a.provider}:${a.model} generate failed (${statusOf(e) ?? "err"})`,
          );
          if (options.abortSignal?.aborted) throw e;
        } finally {
          clearTimeout(timer);
          options.abortSignal?.removeEventListener("abort", onAbort);
        }
      }
      throw lastErr;
    },

    async doStream(options: LanguageModelV3CallOptions): Promise<LanguageModelV3StreamResult> {
      const dead = new Set<string>();
      const started = Date.now();
      for (let pass = 0; pass < 2; pass++) {
        let rateLimitedOnly = true;
        let waitMs: number | null = null;
        let dailyCount = 0;
        let tries = 0;
        const note = (e: unknown, a: ProviderAttempt) => {
          if (statusOf(e) === 429) {
            const err = e as { responseHeaders?: Record<string, string>; responseBody?: string };
            const w = retryAfterMs(err?.responseHeaders);
            if (noteCooldown(a, w, err?.responseBody)) dailyCount++;
            else if (w != null) waitMs = waitMs == null ? w : Math.min(waitMs, w);
          } else rateLimitedOnly = false;
        };
        for (const a of usableAttempts(attempts)) {
          tries++;
          if (dead.has(a.provider)) continue;
          if (options.abortSignal?.aborted) break;
          const ctrl = new AbortController();
          const onAbort = () => ctrl.abort();
          options.abortSignal?.addEventListener("abort", onAbort);
          const timer = setTimeout(() => ctrl.abort(), firstTimeout);
          let reader: ReadableStreamDefaultReader<LanguageModelV3StreamPart> | null = null;
          try {
            const res = await modelFor(a).doStream({ ...options, abortSignal: ctrl.signal });
            reader = res.stream.getReader();
            const buffered: LanguageModelV3StreamPart[] = [];
            let committed = false;
            let failed: unknown = null;
            while (!committed) {
              const { done, value } = await reader.read();
              if (done) {
                failed = new Error("empty stream");
                break;
              }
              if (value.type === "error") {
                failed = value.error;
                break;
              }
              if (value.type === "finish") {
                // Beendet ohne jeglichen Inhalt (z. B. Tokens nur fürs Reasoning).
                failed = new Error("finished without content");
                break;
              }
              buffered.push(value);
              if (COMMIT_TYPES.has(value.type)) committed = true;
            }
            if (!committed) {
              reader.cancel().catch(() => {});
              console.warn(
                `[ai:${tag}] ${a.provider}:${a.model} stream failed before content (${statusOf(failed) ?? (failed as Error)?.message ?? "err"})`,
              );
              const st = statusOf(failed);
              if (st === 401 || st === 403) dead.add(a.provider);
              note(failed, a);
              continue;
            }
            clearTimeout(timer);
            used = `${a.provider}:${a.model}`;
            const r = reader;
            const stream = new ReadableStream<LanguageModelV3StreamPart>({
              start(controller) {
                for (const p of buffered) controller.enqueue(p);
              },
              async pull(controller) {
                try {
                  const { done, value } = await r.read();
                  if (done) {
                    options.abortSignal?.removeEventListener("abort", onAbort);
                    controller.close();
                  } else controller.enqueue(value);
                } catch (e) {
                  controller.error(e);
                }
              },
              cancel(reason) {
                options.abortSignal?.removeEventListener("abort", onAbort);
                return r.cancel(reason);
              },
            });
            return { ...res, stream };
          } catch (e) {
            reader?.cancel().catch(() => {});
            const st = statusOf(e);
            console.warn(
              `[ai:${tag}] ${a.provider}:${a.model} failed (${st ?? (ctrl.signal.aborted ? "timeout" : (e as Error)?.message)})`,
            );
            if (st === 401 || st === 403) dead.add(a.provider);
            note(e, a);
          } finally {
            clearTimeout(timer);
          }
          options.abortSignal?.removeEventListener("abort", onAbort);
        }
        const wait = Math.min(SECOND_PASS_MAX_MS, Math.max(SECOND_PASS_MIN_MS, waitMs ?? 4000));
        if (pass > 0 || !rateLimitedOnly || options.abortSignal?.aborted) break;
        if (dailyCount >= tries) break; // nur Tageslimits: Warten hilft nicht
        if (Date.now() - started + wait > 20_000) break;
        console.warn(`[ai:${tag}] all rate-limited, retrying in ${wait} ms`);
        await sleep(wait);
      }
      used = "offline";
      console.error(`[ai:${tag}] all providers failed (${attempts.length} attempts)`);
      return { stream: syntheticTextStream(opts.offlineText ?? OFFLINE_REPLY_DE) };
    },
  };
  return model;
}
