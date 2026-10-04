import { createFileRoute } from "@tanstack/react-router";
import { guardRequestPersistent } from "@/lib/apiGuard";
import { SUBSTANCES, CATEGORY_LABEL } from "@/lib/substances";
import { dangerousMixWarnings } from "@/lib/safetyRules";
import {
  resolveResponseLanguage,
  responseLanguageBlock,
  type ResponseLanguage,
} from "@/lib/language";
import { translateContent } from "@/lib/substanceLocale";

/**
 * Wissens-Tool für den Echtzeit-Sprachmodus: Gemini Live ruft "wissen_suchen"
 * auf, der Browser leitet die Frage hierher weiter. Liefert feste
 * Sicherheitswarnungen, App-Datenbank-Fakten und Treffer aus dem trainierten
 * Wissensindex (Embeddings) — als kompakten Text.
 */
function escapeRe(v: string) {
  return v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function substanceFacts(q: string, language: ResponseLanguage): string {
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
        `${s.name} (${translateContent(CATEGORY_LABEL[s.category], language)}): ${translateContent(s.shortDescription, language)} ${language === "en" ? "Onset" : "Wirkungseintritt"} ${translateContent(s.onset, language)}, ${language === "en" ? "duration" : "Dauer"} ${translateContent(s.duration, language)}.${
          s.warnings?.length
            ? ` ${language === "en" ? "Warnings" : "Warnungen"}: ${s.warnings
                .slice(0, 3)
                .map((warning) => translateContent(warning, language))
                .join(" ")}`
            : ""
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
        const { q, language } = (await request.json().catch(() => ({}))) as {
          q?: unknown;
          language?: unknown;
        };
        const query = typeof q === "string" ? q.replace(/[\u0000-\u001F]/g, " ").slice(0, 500) : "";
        if (query.trim().length < 2) return Response.json({ ergebnis: "" });
        const responseLanguage = resolveResponseLanguage(language, query);
        const warnings = dangerousMixWarnings(query, responseLanguage);
        const { knowledgeBlock } = await import("@/lib/aiTraining.server");
        const learned = (await knowledgeBlock(query, 4)).slice(0, 2500);
        const parts = [
          warnings.length
            ? `${responseLanguage === "en" ? "MANDATORY WARNING" : "PFLICHT-WARNUNG"}:\n${warnings.join("\n")}`
            : "",
          substanceFacts(query, responseLanguage)
            ? `${responseLanguage === "en" ? "App database" : "App-Datenbank"}:\n${substanceFacts(query, responseLanguage)}`
            : "",
          learned.trim(),
        ].filter(Boolean);
        return Response.json(
          {
            ergebnis:
              (parts.join("\n\n") ||
                (responseLanguage === "en"
                  ? "No matching entries in the RaveSafe database. State honestly that evidence is limited and refer to drug checking."
                  : "Keine passenden Einträge in der RaveSafe-Datenbank. Sag ehrlich, dass die Datenlage dünn ist, und verweise auf Drug-Checking.")) +
              responseLanguageBlock(responseLanguage),
          },
          { headers: { "Cache-Control": "no-store" } },
        );
      },
    },
  },
});
