#!/usr/bin/env bun

import { createFallbackModel, type ProviderAttempt } from "../src/lib/aiProviders.server";

const failures: string[] = [];
const originalFetch = globalThis.fetch;
const calls: Array<{ url: string; model: string }> = [];

const groq1: ProviderAttempt = {
  provider: "groq",
  baseURL: "https://groq-smoke.invalid/v1",
  apiKey: "test",
  model: "groq-one",
  extra: {},
};
const groq2: ProviderAttempt = {
  ...groq1,
  model: "groq-two",
};
const gateway: ProviderAttempt = {
  provider: "gateway",
  baseURL: "https://gateway-smoke.invalid/v1",
  apiKey: "test",
  model: "gateway-ok",
  extra: {},
};

const openai1: ProviderAttempt = {
  provider: "openai",
  baseURL: "https://openai-smoke.invalid/v1",
  apiKey: "test",
  model: "openai-one",
  extra: {},
};
const openai2: ProviderAttempt = {
  ...openai1,
  model: "openai-two",
};

function requestModel(init?: RequestInit): string {
  try {
    const body = JSON.parse(String(init?.body ?? "{}")) as { model?: string };
    return body.model ?? "";
  } catch {
    return "";
  }
}

function okGenerateResponse() {
  return new Response(
    JSON.stringify({
      id: "cmpl-smoke",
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

function okStreamResponse() {
  const payload =
    'data: {"id":"chatcmpl-smoke","object":"chat.completion.chunk","choices":[{"index":0,"delta":{"role":"assistant","content":"ok"},"finish_reason":null}]}\\n\\n' +
    'data: {"id":"chatcmpl-smoke","object":"chat.completion.chunk","choices":[{"index":0,"delta":{},"finish_reason":"stop"}]}\\n\\n' +
    "data: [DONE]\\n\\n";
  return new Response(payload, {
    status: 200,
    headers: { "content-type": "text/event-stream" },
  });
}

globalThis.fetch = (async (input, init) => {
  const url = String(input);
  const model = requestModel(init);
  calls.push({ url, model });

  if (url.includes("groq-smoke.invalid")) {
    return new Response(JSON.stringify({ error: { message: "rate limited" } }), {
      status: 429,
      headers: {
        "content-type": "application/json",
        "retry-after": "60",
      },
    });
  }

  if (url.includes("openai-smoke.invalid")) {
    return new Response(JSON.stringify({ error: { message: "rate limited" } }), {
      status: 429,
      headers: {
        "content-type": "application/json",
        "retry-after": "60",
      },
    });
  }

  if (url.includes("gateway-smoke.invalid")) {
    let stream = false;
    try {
      const body = JSON.parse(String(init?.body ?? "{}")) as { stream?: boolean };
      stream = body.stream === true;
    } catch {
      stream = false;
    }
    if (stream) {
      return new Response(JSON.stringify({ error: { message: "gateway stream unavailable" } }), {
        status: 503,
        headers: { "content-type": "application/json" },
      });
    }
    return okGenerateResponse();
  }

  throw new Error(`Unexpected URL: ${url}`);
}) as typeof fetch;

try {
  const streamModel = createFallbackModel([groq1, groq2, gateway], {
    offlineText: "offline",
    firstTokenTimeoutMs: 1000,
    tag: "same-request-stream-smoke",
  });
  const streamed = await streamModel.doStream({ prompt: [] });
  const reader = streamed.stream.getReader();
  let streamText = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value.type === "text-delta") streamText += value.delta;
  }

  const streamModels = calls.map((c) => c.model);
  if (streamModels.includes("groq-two")) {
    failures.push("Streaming retried a second Groq model after a provider-wide 429.");
  }
  if (!streamModels.includes("gateway-ok")) {
    failures.push("Streaming did not fail over to the independent gateway.");
  }
  if (streamText !== "offline") {
    failures.push(`Streaming fallback returned "${streamText}" instead of "offline".`);
  }

  calls.length = 0;

  const generateModel = createFallbackModel([openai1, openai2, gateway], {
    offlineText: "offline",
    firstTokenTimeoutMs: 1000,
    tag: "same-request-generate-smoke",
  });
  const generated = await generateModel.doGenerate({ prompt: [] });
  const generateModels = calls.map((c) => c.model);
  if (generateModels.includes("openai-two")) {
    failures.push("Generate retried a second OpenAI model after a provider-wide 429.");
  }
  if (!generateModels.includes("gateway-ok")) {
    failures.push("Generate did not fail over to the independent gateway.");
  }
  const text = generated.content
    .filter((part) => part.type === "text")
    .map((part) => part.text)
    .join("");
  if (text !== "ok") {
    failures.push(`Generate fallback returned "${text}" instead of "ok".`);
  }
} finally {
  globalThis.fetch = originalFetch;
}

if (failures.length) {
  console.error("AI same-request cooldown smoke failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log(
  JSON.stringify({
    check: "ai-same-request-cooldown",
    ok: true,
    behavior:
      "provider-wide 429 skips sibling models immediately; stream tries an independent provider and falls back locally if needed",
  }),
);
