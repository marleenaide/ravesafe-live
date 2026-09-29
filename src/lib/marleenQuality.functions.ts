/**
 * Marleen Quality Check — Serverfunktionen.
 *
 * Führt die Testfragen aus `marleenQuality.ts` über dieselbe Provider-Kaskade
 * aus wie Marleen selbst (Groq -> OpenAI -> optionaler Gateway) und bewertet die Antworten
 * gegen die hinterlegten Regeln. Nur mit aktiver Admin-Session.
 */
import { createServerFn } from "@tanstack/react-start";
import {
  QUALITY_CASES,
  evaluateAnswer,
  statusFor,
  type CaseResult,
  type QualityCase,
} from "@/lib/marleenQuality";

export const runMarleenQuality = createServerFn({ method: "POST" })
  .inputValidator((input: { caseIds?: string[] }) => ({
    caseIds: Array.isArray(input?.caseIds) ? input.caseIds.slice(0, 40).map(String) : undefined,
  }))
  .handler(async ({ data }) => {
    await (await import("@/lib/adminSession.server")).requireAdminCapability("ops_apply");
    const { requireCopilotAdmin } = await import("@/lib/copilotSession.server");
    await requireCopilotAdmin();

    const { callModel, CopilotProviderError } = await import("@/lib/copilotModel.server");
    const { loadAiSettings } = await import("@/lib/aiSettings.server");
    const { buildMarleenSystemPrompt } = await import("@/lib/marleenQuality.server");

    const settings = await loadAiSettings();

    const selected: QualityCase[] = data.caseIds?.length
      ? QUALITY_CASES.filter((c) => data.caseIds!.includes(c.id))
      : QUALITY_CASES;

    const results: CaseResult[] = [];
    for (const c of selected) {
      const started = Date.now();
      let answer = "";
      let provider = "—";
      let model = "—";
      let error: string | null = null;
      try {
        const system = buildMarleenSystemPrompt(settings, c.question);
        const res = await callModel(
          [
            { role: "system", content: system },
            { role: "user", content: c.question },
          ],
          { withTools: false, temperature: settings.temperature, responseShape: "raw" },
        );
        answer = res.content.trim();
        provider = res.provider;
        model = res.model;
        if (!answer) error = "Leere Antwort vom Modell.";
      } catch (e) {
        error =
          e instanceof CopilotProviderError
            ? e.message
            : e instanceof Error
              ? e.message
              : "Unbekannter Fehler";
      }
      const ms = Date.now() - started;
      const rules = error ? [] : evaluateAnswer(c, answer);
      results.push({
        caseId: c.id,
        category: c.category,
        title: c.title,
        question: c.question,
        answer,
        provider,
        model,
        ms,
        error,
        rules,
        status: statusFor(rules, error),
      });
    }

    return {
      ok: true as const,
      runAt: new Date().toISOString(),
      settings: {
        provider: settings.provider,
        model: settings.model,
        fallback_model: settings.fallback_model,
        temperature: settings.temperature,
        answer_style: settings.answer_style,
        enabled: settings.enabled,
      },
      results,
    };
  });
