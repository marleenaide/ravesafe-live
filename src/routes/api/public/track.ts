import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { clientIp, guardRequestPersistent } from "@/lib/apiGuard";
import { dailyVisitorId } from "@/lib/visitorHash.server";

/**
 * Öffentlicher Tracking-Endpunkt (ohne Login), nur für die eigene Seite.
 * - Same-Origin-Pflicht + Rate-Limit pro IP (gleicher Mechanismus wie /api/chat).
 * - Payload höchstens 2 KB, strikt validiert.
 * - Land aus dem Vercel-Header, keine IP-Speicherung; Besuchs-Kennung wird
 *   serverseitig täglich neu gebildet (siehe visitorHash.server.ts).
 */
const MAX_BYTES = 2048;

const PageView = z.object({
  type: z.literal("pageview"),
  path: z
    .string()
    .min(1)
    .max(200)
    .regex(/^\/[A-Za-z0-9/_\-.~%]*$/),
  ref: z
    .string()
    .max(120)
    .regex(/^[A-Za-z0-9.-]*(:\d+)?$/)
    .optional(),
  /** Browser eines Admins (lokales Flag nach Admin-Login). */
  int: z.boolean().optional(),
  /** navigator.webdriver – automatisierter Browser (Tests, Crawler). */
  wd: z.boolean().optional(),
});
const UsageEvent = z.object({
  type: z.literal("event"),
  event: z
    .string()
    .min(1)
    .max(60)
    .regex(/^[a-z0-9_:.-]+$/i),
  detail: z.string().max(200).optional(),
  int: z.boolean().optional(),
  wd: z.boolean().optional(),
});
const Body = z.discriminatedUnion("type", [PageView, UsageEvent]);

// Crawler, Link-Vorschauen, Monitoring und automatisierte Browser.
const BOT_UA =
  /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|gtmetrix|puppeteer|playwright|phantom|selenium|webdriver|preview|facebookexternalhit|embedly|quora link|whatsapp|telegram|discord|skype|curl|wget|python|httpx|aiohttp|node-fetch|undici|axios|go-http|okhttp|java\/|libwww|scrapy|feedfetcher|uptime|monitor|pingdom|statuscake|vercel-|semrush|ahrefs|mj12|dataforseo|bytespider|petalbot|gptbot|claudebot|perplexity|ccbot/i;

const PREVIEW_REF =
  /(lovable\.dev|lovableproject\.com|lovable\.app|localhost|127\.0\.0\.1|vercel\.app)$/i;

/** Nur die grobe Geräteklasse, kein User-Agent wird gespeichert. */
function deviceClass(ua: string): "mobile" | "tablet" | "desktop" {
  if (/iPad|Tablet|PlayBook|Silk|(Android(?!.*Mobile))/i.test(ua)) return "tablet";
  if (/Mobi|iPhone|iPod|Android|Windows Phone/i.test(ua)) return "mobile";
  return "desktop";
}

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export const Route = createFileRoute("/api/public/track")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const blocked = await guardRequestPersistent(request, {
          name: "track",
          maxBytes: 2_048,
          limit: 40,
          windowMs: 60_000,
          dailyLimit: 2_000,
        });
        if (blocked) return blocked;

        const len = Number(request.headers.get("content-length") || "0");
        if (len > MAX_BYTES) return json({ ok: false }, 413);
        let raw: string;
        try {
          raw = await request.text();
        } catch {
          return json({ ok: false }, 400);
        }
        if (raw.length > MAX_BYTES) return json({ ok: false }, 413);

        let parsed: z.infer<typeof Body>;
        try {
          const r = Body.safeParse(JSON.parse(raw));
          if (!r.success) return json({ ok: false }, 400);
          parsed = r.data;
        } catch {
          return json({ ok: false }, 400);
        }

        try {
          const country = (request.headers.get("x-vercel-ip-country") || "").slice(0, 2) || null;
          const ua = request.headers.get("user-agent") || "";
          const sid = dailyVisitorId(clientIp(request), ua);
          const isBot = !ua || BOT_UA.test(ua) || parsed.wd === true;

          // Interne Zugriffe (Admin, Tests, Previews) markieren statt verwerfen.
          const host = (
            request.headers.get("x-forwarded-host") ||
            request.headers.get("host") ||
            ""
          )
            .toLowerCase()
            .split(":")[0];
          const cookie = request.headers.get("cookie") || "";
          const refHost = parsed.type === "pageview" ? (parsed.ref || "").split(":")[0] : "";
          let reason: string | null = null;
          if (!/^(www\.)?ravesafe\.app$/.test(host)) reason = "non-production-host";
          else if (parsed.type === "pageview" && parsed.path.startsWith("/admin"))
            reason = "admin-page";
          else if (/(?:^|;\s*)rs_admin=/.test(cookie)) reason = "admin-cookie";
          else if (parsed.int === true) reason = "admin-browser";
          else if (refHost && PREVIEW_REF.test(refHost)) reason = "preview-referrer";
          else if (sid) {
            const { data: prior } = await supabaseAdmin
              .from("page_views")
              .select("id")
              .eq("session_id", sid)
              .eq("is_internal", true)
              .gte("created_at", new Date(Date.now() - 86400_000).toISOString())
              .limit(1);
            if (prior && prior.length) reason = "admin-session";
          }
          const isInternal = reason !== null;

          if (parsed.type === "pageview") {
            await supabaseAdmin.from("page_views").insert({
              path: parsed.path,
              country,
              session_id: sid,
              referrer: parsed.ref || null,
              device: deviceClass(ua),
              is_bot: isBot,
              is_internal: isInternal,
              internal_reason: reason,
            });
          } else {
            await supabaseAdmin.from("usage_events").insert({
              event_type: parsed.event,
              detail: parsed.detail?.trim() || null,
              session_id: sid,
              is_bot: isBot,
              is_internal: isInternal,
            });
          }

          // Admin erkannt: frühere Aufrufe derselben Tageskennung nachträglich markieren.
          if (
            sid &&
            (reason === "admin-page" || reason === "admin-cookie" || reason === "admin-browser")
          ) {
            const since = new Date(Date.now() - 86400_000).toISOString();
            await Promise.all([
              supabaseAdmin
                .from("page_views")
                .update({ is_internal: true, internal_reason: "admin-session" })
                .eq("session_id", sid)
                .eq("is_internal", false)
                .gte("created_at", since),
              supabaseAdmin
                .from("usage_events")
                .update({ is_internal: true })
                .eq("session_id", sid)
                .eq("is_internal", false)
                .gte("created_at", since),
            ]);
          }
          return json({ ok: true });
        } catch (e) {
          console.error("track error", e);
          return json({ ok: false }, 500);
        }
      },
    },
  },
});
