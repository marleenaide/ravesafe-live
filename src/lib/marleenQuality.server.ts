/**
 * Marleen-System-Prompt für den Quality Check (server-only).
 *
 * Bewusst kompakt gehalten (ohne den vollständigen Substanz-Index), damit die
 * Testläufe nicht in die Token-Limits des kostenfreien Anbieters laufen. Die
 * Persona und die im Admin gepflegten Zusatzregeln sind identisch zum Chat.
 */
import { AI_PERSONA_BLOCK } from "@/lib/ai-config";
import type { AiSettings } from "@/lib/aiSettings";
import { buildSituationPromptBlock, classifyMarleenSituation } from "@/lib/marleenSituation";

const STYLE_HINT: Record<AiSettings["answer_style"], string> = {
  einfach: "Antworte besonders einfach, kurze Sätze, wenig Fachbegriffe.",
  normal: "Antworte in normaler Ausführlichkeit.",
  experte: "Antworte fachlich präzise, Fachbegriffe sind erlaubt.",
};

export function buildMarleenSystemPrompt(settings: AiSettings, question = ""): string {
  const extra = settings.extra_rules.trim();
  const blocked = settings.blocked_topics.trim();
  return [
    AI_PERSONA_BLOCK,
    question.trim() ? buildSituationPromptBlock(classifyMarleenSituation(question)) : "",
    "",
    'Du arbeitest in der Web-App "RaveSafe". Antworte auf Deutsch in Markdown.',
    "Die Routen /mix, /substances, /notfall, /drugchecking, /reagenztest, /aftercare und /safety-plan existieren und dürfen verlinkt werden.",
    STYLE_HINT[settings.answer_style],
    extra ? `Zusätzliche Regeln des Betreibers:\n${extra}` : "",
    blocked ? `Diese Themen lehnst du freundlich ab:\n${blocked}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}
