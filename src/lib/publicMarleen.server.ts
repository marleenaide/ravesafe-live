/**
 * Public Marleen AI boundary.
 *
 * This module is the only provider boundary used by the public /api/chat route.
 * It intentionally has no access to admin tools, change sets, GitHub, deployments,
 * Supabase admin mutations, or the RaveSafe Ops system prompt.
 */
import {
  buildProviderChain,
  createFallbackModel,
  OFFLINE_REPLY_DE,
} from "@/lib/aiProviders.server";

export async function buildPublicMarleenAttempts() {
  return buildProviderChain();
}

export { createFallbackModel, OFFLINE_REPLY_DE };
