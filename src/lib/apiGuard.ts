// Abuse protection for the paid AI proxy endpoints (/api/chat, /api/tts, /api/akut-coach,
// /api/voice-token) and the public tracking endpoint (/api/public/track).
// - Same-origin check: only our own frontend may call these endpoints.
// - Sliding-window per-IP rate limit (best effort, per worker isolate).
// No secrets are read here, so this module is safe to import from route files.

type Bucket = { hits: number[] };
const buckets = new Map<string, Bucket>();
const MAX_KEYS = 5000;

export function clientIp(request: Request): string {
  const h = request.headers;
  // Vercel setzt x-vercel-forwarded-for / x-real-ip selbst (nicht vom Client
  // fälschbar). cf-connecting-ip nur als letzter Ausweg (anderes Hosting).
  return (
    (h.get("x-vercel-forwarded-for") || "").split(",")[0].trim() ||
    h.get("x-real-ip") ||
    (h.get("x-forwarded-for") || "").split(",")[0].trim() ||
    h.get("cf-connecting-ip") ||
    "unknown"
  );
}

/** Returns true when the request is within the limit. */
export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  if (buckets.size > MAX_KEYS) buckets.clear();
  let b = buckets.get(key);
  if (!b) {
    b = { hits: [] };
    buckets.set(key, b);
  }
  b.hits = b.hits.filter((t) => now - t < windowMs);
  if (b.hits.length >= limit) return false;
  b.hits.push(now);
  return true;
}

/** Rejects cross-origin / scripted callers. Same-origin browser calls always pass. */
export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");
  const host = request.headers.get("host");
  if (!host) return false;
  // Moderne Browser senden Sec-Fetch-Site; alles außer same-origin/same-site
  // (bzw. "none" bei direkter Eingabe) ist ein fremdes Skript/Formular.
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "same-site" && site !== "none") return false;
  const candidate = origin ?? referer;
  // Browsers always send Origin on cross-origin POSTs; a missing value means
  // same-origin form/fetch in some engines — accept only if Referer matches too.
  if (!candidate) return false;
  try {
    return new URL(candidate).host === host;
  } catch {
    return false;
  }
}

export type GuardOptions = {
  limit: number;
  windowMs: number;
  name: string;
  /** Max. Aufrufe pro IP und Tag (Kostenbremse gegen Dauer-Missbrauch). */
  dailyLimit?: number;
  /** Max. Aufrufe über ALLE Besucher pro Tag (harte Budget-Obergrenze). */
  globalDailyLimit?: number;
  /** Max. Größe des Request-Bodys in Bytes (per Content-Length geprüft). */
  maxBytes?: number;
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** Returns a Response when the request must be rejected, otherwise null. */
export function guardRequest(request: Request, opts: GuardOptions): Response | null {
  if (!sameOrigin(request)) {
    return new Response("Forbidden", { status: 403 });
  }
  if (opts.maxBytes) {
    const len = Number(request.headers.get("content-length") || "0");
    if (Number.isFinite(len) && len > opts.maxBytes) {
      return new Response("Payload too large", { status: 413 });
    }
  }
  const ip = clientIp(request);
  // Ohne erkennbare IP keine gemeinsame "unknown"-Sperre für alle — dann
  // greifen nur die globalen Limits.
  const ok = ip === "unknown" || rateLimit(`${opts.name}:${ip}`, opts.limit, opts.windowMs);
  if (!ok) {
    return new Response("Too many requests", {
      status: 429,
      headers: { "Retry-After": String(Math.ceil(opts.windowMs / 1000)) },
    });
  }
  if (
    opts.dailyLimit &&
    ip !== "unknown" &&
    !rateLimit(`${opts.name}:day:${ip}`, opts.dailyLimit, DAY_MS)
  ) {
    return new Response("Daily limit reached", {
      status: 429,
      headers: { "Retry-After": "3600" },
    });
  }
  if (opts.globalDailyLimit && !rateLimit(`${opts.name}:day:all`, opts.globalDailyLimit, DAY_MS)) {
    return new Response("Service budget reached, please try again later", {
      status: 429,
      headers: { "Retry-After": "3600" },
    });
  }
  return null;
}

/**
 * Dauerhafte Tageslimits, serverseitig in der Datenbank gezählt.
 * Hält auch bei mehreren parallelen Server-Prozessen und Neustarts stand,
 * sodass die Kostenbremse nicht durch IP-Wechsel oder Isolate-Resets fällt.
 * Läuft NACH dem schnellen In-Memory-Check; bei Datenbankstörung greifen
 * weiterhin die In-Memory-Limits (fail-open gegenüber Ausfällen, nicht
 * gegenüber Missbrauch).
 */
export async function guardRequestPersistent(
  request: Request,
  opts: GuardOptions,
): Promise<Response | null> {
  const quick = guardRequest(request, opts);
  if (quick) return quick;
  if (!opts.dailyLimit && !opts.globalDailyLimit) return null;
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { hashedIpBucket } = await import("@/lib/visitorHash.server");
    const ip = clientIp(request);
    if (opts.dailyLimit && ip !== "unknown") {
      // Nur eine täglich gesalzene Prüfsumme der IP landet in der Datenbank.
      const { data, error } = await supabaseAdmin.rpc("api_rate_hit", {
        p_bucket: `${opts.name}:${hashedIpBucket(ip)}`,
      });
      if (!error && typeof data === "number" && data > opts.dailyLimit) {
        return new Response("Daily limit reached", {
          status: 429,
          headers: { "Retry-After": "3600" },
        });
      }
    }
    if (opts.globalDailyLimit) {
      const { data, error } = await supabaseAdmin.rpc("api_rate_hit", {
        p_bucket: `${opts.name}:all`,
      });
      if (!error && typeof data === "number" && data > opts.globalDailyLimit) {
        return new Response("Service budget reached, please try again later", {
          status: 429,
          headers: { "Retry-After": "3600" },
        });
      }
    }
  } catch {
    // Datenbank nicht erreichbar — die In-Memory-Limits bleiben aktiv.
  }
  return null;
}
