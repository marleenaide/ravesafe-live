/**
 * RaveSafe Ops AI boundary.
 *
 * Internal/admin-only provider boundary. Public Marleen must never import this
 * module. Ops uses the same provider infrastructure/secrets but a separate
 * application role, prompt, toolset and audit surface.
 */
import { buildProviderChain, chatCompletionWithFallback } from "@/lib/aiProviders.server";
import { OPS_CHANGE_TOOLS, OPENAI_TOOLS } from "@/lib/copilotTools.server";

export async function buildOpsProviderChain() {
  const attempts = await buildProviderChain();

  // Keep internal Ops traffic off Groq while a healthy independent gateway is
  // available. Ops can fan out into several completions per run; making the
  // gateway primary prevents those bursts from consuming the same Groq
  // rate-limit budget used by public Marleen. Groq remains an automatic
  // fallback if the gateway is unavailable.
  const gateway = attempts.filter((attempt) => attempt.provider === "gateway");
  const remaining = attempts.filter((attempt) => attempt.provider !== "gateway");
  return [...gateway, ...remaining];
}

export async function opsChatCompletion(
  body: Record<string, unknown>,
  opts: {
    attempts?: Awaited<ReturnType<typeof buildOpsProviderChain>>;
    timeoutMs?: number;
    accept?: (json: {
      choices?: { message?: { content?: string | null; tool_calls?: unknown[] } }[];
    }) => boolean;
    shrink?: (body: Record<string, unknown>) => Record<string, unknown>;
  } = {},
) {
  return chatCompletionWithFallback(body, {
    ...opts,
    attempts: opts.attempts,
    tag: "ops",
  });
}

export const OPS_OPENAI_TOOLS = OPENAI_TOOLS;
export const OPS_CHANGE_TOOLSET = OPS_CHANGE_TOOLS;
