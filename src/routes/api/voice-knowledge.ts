import { createFileRoute } from "@tanstack/react-router";
import { guardRequestPersistent } from "@/lib/apiGuard";
import { SUBSTANCES, CATEGORY_LABEL } from "@/lib/substances";
import { dangerousMixWarnings } from "@/lib/safetyRules";

/**
 * Wissens-Tool für den Echtzeit-Sprachmodus: Gemini Live ruft "wissen_suchen"
 * auf, der Browser leitet die Frage hierher weiter. Liefert feste
 * Sicherheitswarnungen, App-Datenbank-Fakten und Treffer aus dem trainierten
 * Wissensindex (Embeddings) — als kompakten Text.
 */
function escapeRe(v: string) {
  return v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function substanceFacts(q: string): string {
  const t = q.toLowerCase();
  const hits = SUBSTANCES.filter((s) =>
    [s.name, ...(s.aliases ?? [])].some((n) => {
      const k = n?.trim().toLowerCase();
      if (!k || k.length < 2) return false;
      return new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRe(k)}($|[^\\p{L}\\p{N}])`, "u").test(t);
    }),
  ).slice(0, 4);
  return hits
    .map(
      (s) =>
        `${s.name} (${CATEGORY_LABEL[s.category]}): ${s.shortDescription} Wirkungseintritt ${s.onset}, Dauer ${s.duration}.${
          s.warnings?.length ? ` Warnungen: ${s.warnings.slice(0, 3).join(" ")}` : ""
        }`,
    )
    .join("\n");
}

export const Route = createFileRoute("/api/voice-knowledge")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        const blocked = await guardRequestPersistent(request, {
          name: "voice-knowledge",
          maxBytes: 4_096,
          limit: 30,
          windowMs: 60_000,
          dailyLimit: 400,
          globalDailyLimit: 10_000,
        });
        if (blocked) return blocked;
        const { q } = (await request.json().catch(() => ({}))) as { q?: unknown };
        const query = typeof q === "string" ? q.replace(/[\u0000-\u001F]/g, " ").slice(0, 500) : "";
        if (query.trim().length < 2) return Response.json({ ergebnis: "" });
        const warnings = dangerousMixWarnings(query);
        const { knowledgeBlock } = await import("@/lib/aiTraining.server");
        const learned = (await knowledgeBlock(query, 4)).slice(0, 2500);
        const parts = [
          warnings.length ? `PFLICHT-WARNUNG:\n${warnings.join("\n")}` : "",
          substanceFacts(query) ? `App-Datenbank:\n${substanceFacts(query)}` : "",
          learned.trim(),
        ].filter(Boolean);
        return Response.json(
          {
            ergebnis:
              parts.join("\n\n") ||
              "Keine passenden Einträge in der RaveSafe-Datenbank. Sag ehrlich, dass die Datenlage dünn ist, und verweise auf Drug-Checking.",
          },
          { headers: { "Cache-Control": "no-store" } },
        );
      },
    },
  },
});
