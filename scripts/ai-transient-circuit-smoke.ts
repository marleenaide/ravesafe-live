#!/usr/bin/env bun

import {
  chatCompletionWithFallback,
  type ProviderAttempt,
} from "../src/lib/aiProviders.server";

const originalFetch = globalThis.fetch;
const failures: string[] = [];
const calls: string[] = [];

const gateway: ProviderAttempt = {
  provider: "gateway",
  baseURL: "https://gateway-transient-smoke.invalid/v1",
  apiKey: "test",
  model: "gateway-ok",
  extra: {},
};

const groqOne: ProviderAttempt = {
  provider: "groq",
  baseURL: "https://groq-transient-smoke.invalid/v1",
  apiKey: "test",
  model: "groq-one",
  extra: {},
};
const groqTwo: ProviderAttempt = { ...groqOne, model: "groq-two" };

const openaiOne: ProviderAttempt = {
  provider: "openai",
  baseURL: "https://openai-timeout-smoke.invalid/v1",
  apiKey: "test",
  model: "openai-one",
  extra: {},
};
const openaiTwo: ProviderAttempt = { ...openaiOne, model: "openai-two" };

function requestModel(init?: RequestInit): string {
  try {
    const body = JSON.parse(String(init?.body ?? "{}")) as { model?: string };
    return body.model ?? "";
  } catch {
    return "";
  }
}

function okResponse() {
  return new Response(
    JSON.stringify({
      id: "cmpl-transient-smoke",
      object: "chat.completion",
      choices: [
        {
          index: 0,
          message: { role: "assistant", content: "ok" },
          finish_reason: "stop",
        },
      ],
      usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
    }),
    { status: 200, headers: { "content-type": "application/json" } },
  );
}

globalThis.fetch = (async (input, init) => {
  const url = String(input);
  const model = requestModel(init);
  calls.push(model);

  if (url.includes("groq-transient-smoke.invalid")) {
    return new Response(JSON.stringify({ error: { message: "temporary upstream failure" } }), {
      status: 503,
      headers: { "content-type": "application/json" },
    });
  }

  if (url.includes("openai-timeout-smoke.invalid")) {
    return await new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      const abort = () => reject(new DOMException("Aborted", "AbortError"));
      if (signal?.aborted) {
        abort();
        return;
      }
      signal?.addEventListener("abort", abort, { once: true });
    });
  }

  if (url.includes("gateway-transient-smoke.invalid")) {
    return okResponse();
  }

  throw new Error(`Unexpected URL: ${url}`);
}) as typeof fetch;

try {
  const serverResult = await chatCompletionWithFallback(
    { messages: [{ role: "user", content: "503 test" }] },
    {
      attempts: [groqOne, groqTwo, gateway],
      timeoutMs: 100,
      tag: "transient-503-smoke",
    },
  );

  if (serverResult.provider !== "gateway") {
    failures.push(`503 failover used ${serverResult.provider} instead of gateway.`);
  }
  if (calls.includes("groq-two")) {
    failures.push("503 path retried a sibling Groq model in the same request.");
  }

  calls.length = 0;
  const second503 = await chatCompletionWithFallback(
    { messages: [{ role: "user", content: "503 test again" }] },
    {
      attempts: [groqOne, groqTwo, gateway],
      timeoutMs: 100,
      tag: "transient-503-repeat-smoke",
    },
  );
  if (second503.provider !== "gateway") {
    failures.push("503 repeat request did not use the healthy independent provider.");
  }
  if (calls.some((model) => model.startsWith("groq-"))) {
    failures.push("503 repeat request hit Groq again during transient cooldown.");
  }

  calls.length = 0;
  const timeoutResult = await chatCompletionWithFallback(
    { messages: [{ role: "user", content: "timeout test" }] },
    {
      attempts: [openaiOne, openaiTwo, gateway],
      timeoutMs: 25,
      tag: "transient-timeout-smoke",
    },
  );
  if (timeoutResult.provider !== "gateway") {
    failures.push(`Timeout failover used ${timeoutResult.provider} instead of gateway.`);
  }
  if (calls.includes("openai-two")) {
    failures.push("Timeout path retried a sibling OpenAI model in the same request.");
  }

  calls.length = 0;
  const secondTimeout = await chatCompletionWithFallback(
    { messages: [{ role: "user", content: "timeout test again" }] },
    {
      attempts: [openaiOne, openaiTwo, gateway],
      timeoutMs: 25,
      tag: "transient-timeout-repeat-smoke",
    },
  );
  if (secondTimeout.provider !== "gateway") {
    failures.push("Timeout repeat request did not use the healthy independent provider.");
  }
  if (calls.some((model) => model.startsWith("openai-"))) {
    failures.push("Timeout repeat request hit OpenAI again during transient cooldown.");
  }
} finally {
  globalThis.fetch = originalFetch;
}

if (failures.length) {
  console.error("AI transient circuit smoke failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log(
  JSON.stringify({
    check: "ai-transient-circuit",
    ok: true,
    behavior:
      "503 and timeout failures short-circuit sibling models and immediate repeat requests while preserving independent-provider failover",
  }),
);
