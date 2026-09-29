/**
 * Admin-Serverfunktionen für das Marleen-Training.
 * Alle Funktionen sind admin-geschützt und verändern ausschliesslich den
 * Wissensindex (`ai_knowledge`) — niemals produktive Inhalte oder Einstellungen.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireCopilotAdmin } from "@/lib/copilotSession.server";
import type {
  TrainingSource,
  TrainingStatus,
  TrainingRunResult,
  KnowledgeHit,
} from "@/lib/aiTraining.server";

export type { TrainingSource, TrainingStatus, TrainingRunResult, KnowledgeHit };

const SourceEnum = z.enum(["substance", "mix", "safety", "site_content", "ui_text", "post"]);
const SourcesInput = z.object({ sources: z.array(SourceEnum).min(1) });

export const trainingStatus = createServerFn({ method: "GET" }).handler(async () => {
    await (await import("@/lib/adminSession.server")).requireAdminCapability("read");
  await requireCopilotAdmin();
  const { trainingStatusInternal } = await import("@/lib/aiTraining.server");
  return trainingStatusInternal();
});

export const trainingRun = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    SourcesInput.extend({ limit: z.number().int().min(1).max(60).default(20) }).parse(d),
  )
  .handler(async ({ data }) => {
    await (await import("@/lib/adminSession.server")).requireAdminCapability("ops_apply");
    await requireCopilotAdmin();
    const { runTrainingBatch } = await import("@/lib/aiTraining.server");
    return runTrainingBatch(data.sources as TrainingSource[], data.limit);
  });

export const trainingClear = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => SourcesInput.parse(d))
  .handler(async ({ data }) => {
    await (await import("@/lib/adminSession.server")).requireAdminCapability("ops_apply");
    await requireCopilotAdmin();
    const { clearKnowledge } = await import("@/lib/aiTraining.server");
    return { removed: await clearKnowledge(data.sources as TrainingSource[]) };
  });

export const trainingSearch = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ query: z.string().min(2).max(500) }).parse(d))
  .handler(async ({ data }) => {
    await (await import("@/lib/adminSession.server")).requireAdminCapability("ops_apply");
    await requireCopilotAdmin();
    const { searchKnowledge } = await import("@/lib/aiTraining.server");
    try {
      return { hits: await searchKnowledge(data.query, 6), error: null as string | null };
    } catch (e) {
      return { hits: [] as KnowledgeHit[], error: e instanceof Error ? e.message : "Fehler" };
    }
  });
