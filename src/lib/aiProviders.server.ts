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
  extra: Record<string, unknown>;
};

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

const NON_CHAT = /whisper|orpheus|tts|guard|safeguard|compound|allam|playai/i;
export const MAX_GROQ_MODELS = 4;
const GROQ_MODELS_TTL_OK = 5 * 60_000;
const GROQ_MODELS_TTL_FAIL = 30_000;

type GroqModelsState = {
  at: number;
  key: string;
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

export function groqModelChain(preferred: string, state: GroqModelsState | null): string[] {
  const wanted = [preferred, ...GROQ_MODEL_PREFERENCE].filter(Boolean);
  let chain: string[];
  if (state?.status === "ok" && state.ids.length > 0) {
    const avail = new Set(state.ids);
    const extras = state.ids.filter((id) => !NON_CHAT.test(id)).sort();
    chain = [...wanted, ...extras].filter((id) => avail.has(id) && !NON_CHAT.test(id));
  } else {
    chain = wanted.filter((id) => !NON_CHAT.test(id));
  }
  return [...new Set(chain)].slice(0, MAX_GROQ_MODELS);
}

export function groqExtras(model: string): Record<string, unknown> {
  if (model.startsWith("openai/gpt-oss")) {
    return { reasoning_effort: "low", include_reasoning: false };
  }
  if (/qwen3/i.test(model)) return { reasoning_format: "hidden" };
  return {};
}

export async function buildProviderChain(settingsIn?: AiSettings): Promise<ProviderAttempt[]> {
  const settings = settingsIn ?? (await loadAiSettings());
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

  const gatewayAttempts: ProviderAttempt[] = [];
  if (gateway) {
    const preferred =
      gateway.isGemini && settings.fallback_model?.startsWith("gemini-")
        ? [settings.fallback_model]
        : [];
    const models = [...new Set([...preferred, ...gateway.models])].slice(0, 4);
    if (models.length === 0 && settings.fallback_model) models.push(settings.fallback_model);
    for (const model of models) {
      gatewayAttempts.push({
        provider: "gateway",
        baseURL: gateway.baseURL,
        apiKey: gateway.apiKey,
        model,
        extra: {},
      });
    }
  }

  // Provider diversity first: after one Groq attempt, immediately give the
  // independent gateway a chance. If Groq hits an org-wide TPM limit, trying
  // three more Groq models only wastes latency and produces the same failure.
  const groqAttempts = out.splice(0, out.length);
  if (p === "gateway") return [...gatewayAttempts, ...groqAttempts];
  if (p === "groq") return [...groqAttempts, ...gatewayAttempts];
  return [
    ...(groqAttempts.length ? [groqAttempts[0]] : []),
    ...gatewayAttempts,
    ...groqAttempts.slice(1),
  ];
}

export const OFFLINE_REPLY_DE =
  "Ich bin gerade leider überlastet und kann dir in diesem Moment nicht antworten — bitte versuch es in einer Minute noch einmal. 💜\n\n" +
  "In der Zwischenzeit findest du alle Infos zu Substanzen, Mischkonsum und Safer Use weiterhin in der App (z. B. unter **Wissen** und **Mix-Check**).\n\n" +
  "**Bei akuter Gefahr (Atemnot, Bewusstlosigkeit, Krampfanfall, Überhitzung, Brustschmerz): sofort 112 anrufen.**";

export type ChatCompletionResult = {
  json: {
    usage?: {
      prompt_tokens?: number;
      completion_tokens?: number;
      total_tokens?: number;
    };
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
    readonly detail: {
      provider: string;
      status?: number;
      attempts: number;
      tried: string[];
    },
  ) {
    super(message);
    this.name = "AllProvidersFailedError";
  }
}

export type ChatCompletionJson = {
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  };
  choices?: {
    message?: { content?: string | null; tool_calls?: unknown[] };
    finish_reason?: string;
  }[];
};

type ChatCompletionBody = Record<string, unknown>;

export async function chatCompletionWithFallback(
  body: ChatCompletionBody,
  opts: {
    attempts?: ProviderAttempt[];
    timeoutMs?: number;
    tag?: string;
    accept?: (json: ChatCompletionJson) => boolean;
    shrink?: (body: ChatCompletionBody) => ChatCompletionBody;
  } = {},
): Promise<{ json: ChatCompletionJson; provider: ProviderName; model: string }> {
  const attempts = usableAttempts(opts.attempts ?? (await buildProviderChain()));
  if (attempts.length === 0) {
    throw new AllProvidersFailedError("Kein KI-Anbieter verfügbar.", {
      provider: "keiner",
      attempts: 0,
      tried: [],
    });
  }

  let requestBody = body;
  let shrunk = false;
  const tried: string[] = [];
  let lastStatus: number | undefined;
  let lastMessage = "KI-Anbieter nicht erreichbar.";

  for (const a of attempts) {
    if ((providerCooldownUntil.get(a.provider) ?? 0) > Date.now()) continue;
    const key = attemptKey(a);
    tried.push(key);
    const startedAt = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 25_000);

    try {
      const res = await fetch(`${a.baseURL.replace(/\/$/, "")}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${a.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ ...requestBody, model: a.model, ...a.extra }),
        signal: controller.signal,
      });

      const raw = await res.text();
      let json: ChatCompletionJson | null = null;
      try {
        json = JSON.parse(raw) as ChatCompletionJson;
      } catch {
        json = null;
      }

      if (res.ok && json && (!opts.accept || opts.accept(json))) {
        const latencyMs = Date.now() - startedAt;
        console.info(
          JSON.stringify({
            event: "ai_completion",
            tag: opts.tag ?? "chat",
            provider: a.provider,
            model: a.model,
            latency_ms: latencyMs,
            input_tokens: json.usage?.prompt_tokens ?? null,
            output_tokens: json.usage?.completion_tokens ?? null,
            total_tokens: json.usage?.total_tokens ?? null,
          }),
        );
        return { json, provider: a.provider, model: a.model };
      }

      const status = res.status || undefined;
      lastStatus = status;
      lastMessage = json
        ? statusMessage(status)
        : `KI-Anbieter antwortet mit ungültigem JSON (Status ${status ?? "unbekannt"}).`;

      if (status === 413 && !shrunk && opts.shrink) {
        requestBody = opts.shrink(requestBody);
        shrunk = true;
        continue;
      }

      if (status === 429) {
        const retryMs = retryAfterMs(res.headers);
        console.warn(
          JSON.stringify({
            event: "ai_provider_failure",
            tag: opts.tag ?? "chat",
            provider: a.provider,
            model: a.model,
            status,
            latency_ms: Date.now() - startedAt,
            retry_after_ms: retryMs,
          }),
        );
        noteCooldown(a, retryMs, raw);
        // Rate limits are provider-wide often enough that immediately trying
        // the same provider again on the next request creates a retry storm.
        // Keep a small headroom beyond Retry-After and let an independent
        // provider handle traffic while the cooldown is active.
        noteProviderRateLimit(a, retryMs);
      } else if (isServerFailure(status)) {
        const cooldownMs = noteProviderTransientFailure(a);
        console.warn(
          JSON.stringify({
            event: "ai_provider_failure",
            tag: opts.tag ?? "chat",
            provider: a.provider,
            model: a.model,
            status,
            latency_ms: Date.now() - startedAt,
            cooldown_ms: cooldownMs,
          }),
        );
      }
      continue;
    } catch (e) {
      lastStatus = statusOf(e);
      console.warn(
        JSON.stringify({
          event: "ai_provider_exception",
          tag: opts.tag ?? "chat",
          provider: a.provider,
          model: a.model,
          status: lastStatus ?? null,
          latency_ms: Date.now() - startedAt,
        }),
      );
      lastMessage = (e as Error)?.message || "KI-Anbieter nicht erreichbar.";
      if (controller.signal.aborted) lastMessage = "Zeitüberschreitung beim KI-Anbieter.";
      if (controller.signal.aborted || lastStatus == null || isServerFailure(lastStatus)) {
        noteProviderTransientFailure(a);
      }
    } finally {
      clearTimeout(timer);
    }
  }

  throw new AllProvidersFailedError(lastMessage, {
    provider: attempts[attempts.length - 1]?.provider ?? "keiner",
    status: lastStatus,
    attempts: tried.length,
    tried,
  });
}

function statusMessage(status: number | undefined): string {
  if (status === 429) return "Zu viele Anfragen an den KI-Anbieter — bitte kurz warten.";
  if (status === 413) return "Die Anfrage ist für das Minutenlimit des KI-Anbieters zu groß.";
  if (status === 402) return "Das KI-Guthaben des Anbieters ist aufgebraucht.";
  if (status === 401 || status === 403) return "Der KI-Schlüssel wird abgelehnt.";
  if (status) return `Der KI-Anbieter antwortet nicht (Status ${status}).`;
  return "Der KI-Anbieter ist momentan nicht erreichbar.";
}

function retryAfterMs(headers: Record<string, string> | Headers | undefined | null): number | null {
  if (!headers) return null;
  const get = (k: string) =>
    headers instanceof Headers ? headers.get(k) : (headers[k] ?? headers[k.toLowerCase()]);
  const ra = Number(get("retry-after"));
  if (Number.isFinite(ra) && ra > 0) return ra * 1000;
  const reset = get("x-ratelimit-reset-tokens");
  if (reset) {
    let ms = 0;
    for (const [, n, u] of reset.matchAll(/([\d.]+)(ms|s|m)/g)) {
      ms += Number(n) * (u === "ms" ? 1 : u === "s" ? 1000 : 60_000);
    }
    if (ms > 0) return ms;
  }
  return null;
}

const cooldownUntil = new Map<string, number>();
const providerCooldownUntil = new Map<ProviderName, number>();
const attemptKey = (a: ProviderAttempt) => `${a.provider}:${a.model}`;
const TRANSIENT_PROVIDER_COOLDOWN_MS = 5_000;

function isServerFailure(status: number | undefined): boolean {
  return typeof status === "number" && status >= 500 && status <= 599;
}

function noteProviderTransientFailure(a: ProviderAttempt): number {
  const until = Date.now() + TRANSIENT_PROVIDER_COOLDOWN_MS;
  providerCooldownUntil.set(
    a.provider,
    Math.max(providerCooldownUntil.get(a.provider) ?? 0, until),
  );
  return TRANSIENT_PROVIDER_COOLDOWN_MS;
}

function noteProviderRateLimit(a: ProviderAttempt, retryMs: number | null): number {
  // Retry-After is a lower bound. A short safety margin prevents a burst of
  // concurrent requests from landing exactly on the reset boundary.
  const delay = Math.min(Math.max((retryMs ?? 5_000) + 1_500, 5_000), 120_000);
  const until = Date.now() + delay;
  providerCooldownUntil.set(
    a.provider,
    Math.max(providerCooldownUntil.get(a.provider) ?? 0, until),
  );
  return delay;
}
function isDailyLimit(body: unknown): boolean {
  return typeof body === "string" && /per day|\(TPD\)|\(RPD\)|daily/i.test(body);
}
function noteCooldown(a: ProviderAttempt, ms: number | null, body: unknown): boolean {
  if (!isDailyLimit(body)) return false;
  cooldownUntil.set(attemptKey(a), Date.now() + Math.min(Math.max(ms ?? 0, 60_000), 30 * 60_000));
  return true;
}
function isAttemptCoolingDown(a: ProviderAttempt, now = Date.now()): boolean {
  return (
    (cooldownUntil.get(attemptKey(a)) ?? 0) > now ||
    (providerCooldownUntil.get(a.provider) ?? 0) > now
  );
}
function usableAttempts(attempts: ProviderAttempt[]): ProviderAttempt[] {
  const now = Date.now();
  return attempts.filter((a) => !isAttemptCoolingDown(a, now));
}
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
      for (const a of usableAttempts(attempts)) {
        if (isAttemptCoolingDown(a)) continue;
        const ctrl = new AbortController();
        const onAbort = () => ctrl.abort();
        options.abortSignal?.addEventListener("abort", onAbort);
        const timer = setTimeout(() => ctrl.abort(), firstTimeout + 20_000);
        try {
          const r = await modelFor(a).doGenerate({ ...options, abortSignal: ctrl.signal });
          used = `${a.provider}:${a.model}`;
          return r;
        } catch (e) {
          const st = statusOf(e);
          console.warn(`[ai:${tag}] ${a.provider}:${a.model} generate failed (${st ?? "err"})`);
          const userAborted = options.abortSignal?.aborted === true;
          if (!userAborted && st === 429) {
            const err = e as {
              responseHeaders?: Record<string, string>;
              responseBody?: string;
            };
            const retryMs = retryAfterMs(err.responseHeaders);
            noteCooldown(a, retryMs, err.responseBody);
            noteProviderRateLimit(a, retryMs);
          } else if (
            !userAborted &&
            (ctrl.signal.aborted || st == null || isServerFailure(st))
          ) {
            noteProviderTransientFailure(a);
          }
          if (userAborted) throw e;
        } finally {
          clearTimeout(timer);
          options.abortSignal?.removeEventListener("abort", onAbort);
        }
      }
      used = "offline";
      return {
        content: [{ type: "text", text: opts.offlineText ?? OFFLINE_REPLY_DE }],
        finishReason: { unified: "other", raw: "all-providers-failed" },
        usage: {
          inputTokens: { total: 0, noCache: 0, cacheRead: 0, cacheWrite: 0 },
          outputTokens: { total: 0, text: 0, reasoning: 0 },
        },
        warnings: [],
      } as never;
    },

    async doStream(options: LanguageModelV3CallOptions): Promise<LanguageModelV3StreamResult> {
      const dead = new Set<string>();
      for (let pass = 0; pass < 2; pass++) {
        let rateLimitedOnly = true;
        let waitMs: number | null = null;
        let dailyCount = 0;
        let tries = 0;

        for (const a of usableAttempts(attempts)) {
          if (isAttemptCoolingDown(a)) continue;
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
              if (value) {
                buffered.push(value);
                if (COMMIT_TYPES.has(value.type)) committed = true;
              }
            }

            if (!committed) {
              await reader.cancel().catch(() => {});
              console.warn(
                `[ai:${tag}] ${a.provider}:${a.model} stream failed before content (${statusOf(failed) ?? "err"})`,
              );
              const st = statusOf(failed);
              if (st === 401 || st === 403) dead.add(a.provider);
              if (st === 429) rateLimitedOnly = rateLimitedOnly && true;
              else rateLimitedOnly = false;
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
                  } else {
                    controller.enqueue(value);
                  }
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
            if (st === 429) rateLimitedOnly = rateLimitedOnly && true;
            else rateLimitedOnly = false;
            const userAborted = options.abortSignal?.aborted === true;
            if (!userAborted && st === 429) {
              const err = e as {
                responseHeaders?: Record<string, string>;
                responseBody?: string;
              };
              const w = retryAfterMs(err.responseHeaders);
              if (noteCooldown(a, w, err.responseBody)) dailyCount++;
              else if (w != null) waitMs = waitMs == null ? w : Math.min(waitMs, w);
              noteProviderRateLimit(a, w);
            } else if (
              !userAborted &&
              (ctrl.signal.aborted || st == null || isServerFailure(st))
            ) {
              noteProviderTransientFailure(a);
            }
          } finally {
            clearTimeout(timer);
            options.abortSignal?.removeEventListener("abort", onAbort);
          }
        }

        const wait = Math.min(8000, Math.max(1500, waitMs ?? 4000));
        if (pass > 0 || !rateLimitedOnly || options.abortSignal?.aborted) break;
        if (dailyCount >= tries) break;
        await sleep(wait);
      }

      used = "offline";
      console.error(`[ai:${tag}] all providers failed (${attempts.length} attempts)`);
      return { stream: syntheticTextStream(opts.offlineText ?? OFFLINE_REPLY_DE) };
    },
  };

  return model;
}

const COMMIT_TYPES = new Set([
  "text-delta",
  "reasoning-delta",
  "tool-input-start",
  "tool-call",
  "file",
  "source",
]);
