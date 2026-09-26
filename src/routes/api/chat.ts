import "@tanstack/react-start";
import { createFileRoute } from "@tanstack/react-router";
import { convertToModelMessages, stepCountIs, streamText, type UIMessage } from "ai";
import { SUBSTANCES, CATEGORY_LABEL } from "@/lib/substances";
import { AI_MODEL, AI_PERSONA_BLOCK } from "@/lib/ai-config";
import { guardRequestPersistent } from "@/lib/apiGuard";
import { loadAiSettings } from "@/lib/aiSettings.server";
import {
  buildPublicMarleenAttempts,
  createFallbackModel,
  OFFLINE_REPLY_DE,
} from "@/lib/publicMarleen.server";
import { knowledgeBlock } from "@/lib/aiTraining.server";
import { SAFETY_RULES_BLOCK, dangerousMixBlock, dangerousMixWarnings } from "@/lib/safetyRules";
import { marleenTools, MARLEEN_TOOLS_BLOCK } from "@/lib/marleenTools";
