import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { guardRequest } from "@/lib/apiGuard";

/**
 * Zentraler Sammel-Endpunkt für Laufzeitfehler und fehlgeschlagene Requests.
 * - Nur Same-Origin (kein fremder Traffic), zusätzlich IP-Rate-Limit.
 * - Speichert ausschließlich technische Diagnosedaten, keine PII.
 */
export const Route = createFileRoute("/api/public/report-error")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const blocked = guardRequest(request, {
          limit: 30,
          windowMs: 60_000,
          name: "report-error",
        });
        if (blocked) return blocked;

        type Body = {
          fingerprint?: string;
          level?: string;
          kind?: string;
          message?: string;
          stack?: string | null;
          statusCode?: number | null;
          requestUrl?: string | null;
          context?: unknown;
          path?: string;
          release?: string;
          environment?: string;
          sid?: string | null;
        };

        let body: Body;
        try {
          body = (await request.json()) as Body;
        } catch {
          return Response.json({ ok: false, error: "invalid_json" }, { status: 400 });
        }

        const message = (body.message || "").slice(0, 500);
        if (!message) return Response.json({ ok: false, error: "message_required" }, { status: 400 });

        const level = body.level === "warning" ? "warning" : "error";
        const kind = (body.kind || "exception").slice(0, 40);

        try {
          await supabaseAdmin.from("error_events").insert({
            fingerprint: (body.fingerprint || message).slice(0, 300),
            level,
            source: "client",
            kind,
            message,
            stack: (body.stack || "").slice(0, 4000) || null,
            path: (body.path || "").slice(0, 300) || null,
            release: (body.release || "unknown").slice(0, 80),
            environment: (body.environment || "production").slice(0, 40),
            user_agent: (request.headers.get("user-agent") || "").slice(0, 300) || null,
            session_id: (body.sid || "").slice(0, 64) || null,
            status_code:
              typeof body.statusCode === "number" && Number.isFinite(body.statusCode)
                ? body.statusCode
                : null,
            request_url: (body.requestUrl || "").slice(0, 300) || null,
            context:
              body.context && typeof body.context === "object"
                ? JSON.parse(JSON.stringify(body.context))
                : null,
          });
        } catch (e) {
          console.error("report-error insert failed", e);
          return Response.json({ ok: false }, { status: 500 });
        }

        return Response.json({ ok: true });
      },
    },
  },
});
