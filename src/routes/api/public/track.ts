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
});
const UsageEvent = z.object({
  type: z.literal("event"),
  event: z
    .string()
    .min(1)
    .max(60)
    .regex(/^[a-z0-9_:.-]+$/i),
  detail: z.string().max(200).optional(),
});
const Body = z.discriminatedUnion("type", [PageView, UsageEvent]);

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
          const sid = dailyVisitorId(clientIp(request), request.headers.get("user-agent") || "");

          if (parsed.type === "pageview") {
            await supabaseAdmin.from("page_views").insert({
              path: parsed.path,
              country,
              session_id: sid,
              referrer: parsed.ref || null,
            });
          } else {
            await supabaseAdmin.from("usage_events").insert({
              event_type: parsed.event,
              detail: parsed.detail?.trim() || null,
              session_id: sid,
            });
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
