#!/usr/bin/env bun

import {
  AllProvidersFailedError,
  chatCompletionWithFallback,
  createFallbackModel,
  type ProviderAttempt,
} from "../src/lib/aiProviders.server";

const attempt: ProviderAttempt = {
  provider: "groq",
  baseURL: "https://cooldown-smoke.invalid/v1",
  apiKey: "test-key",
  model: "test-model",
  extra: {},
};

const originalFetch = globalThis.fetch;
let fetchCalls = 0;
const failures: string[] = [];

globalThis.fetch = (async () => {
  fetchCalls += 1;
  return new Response(JSON.stringify({ error: { message: "rate limited" } }), {
    status: 429,
    headers: {
      "content-type": "application/json",
      "retry-after": "60",
    },
  });
}) as typeof fetch;

try {
  let firstFailed = false;
  try {
    await chatCompletionWithFallback(
      { messages: [{ role: "user", content: "test" }] },
      { attempts: [attempt], timeoutMs: 1000, tag: "cooldown-smoke" },
    );
  } catch (error) {
    firstFailed = error instanceof AllProvidersFailedError;
  }

  if (!firstFailed) failures.push("Initial 429 did not surface as AllProvidersFailedError.");
  if (fetchCalls !== 1) failures.push(`Initial request made ${fetchCalls} fetches instead of 1.`);

  let secondFailed = false;
  let secondAttempts: number | null = null;
  try {
    await chatCompletionWithFallback(
      { messages: [{ role: "user", content: "test again" }] },
      { attempts: [attempt], timeoutMs: 1000, tag: "cooldown-smoke" },
    );
  } catch (error) {
    secondFailed = error instanceof AllProvidersFailedError;
    if (error instanceof AllProvidersFailedError) secondAttempts = error.detail.attempts;
  }

  if (!secondFailed) failures.push("Cooldown request did not fail fast.");
  if (secondAttempts !== 0) {
    failures.push(
      `Cooldown request reported ${secondAttempts ?? "unknown"} provider attempts instead of 0.`,
    );
  }
  if (fetchCalls !== 1) {
    failures.push(`Provider was called again during cooldown (fetches=${fetchCalls}).`);
  }

  const model = createFallbackModel([attempt], {
    offlineText: "offline",
    tag: "cooldown-stream-smoke",
  });
  const result = await model.doStream({ prompt: [] });
  const reader = result.stream.getReader();
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value.type === "text-delta") text += value.delta;
  }

  if (text !== "offline") failures.push(`Stream cooldown fallback returned "${text}".`);
  if (model.lastUsed() !== "offline") {
    failures.push(`Stream cooldown fallback reported provider "${model.lastUsed()}".`);
  }
  if (fetchCalls !== 1) {
    failures.push(`Stream path called provider during cooldown (fetches=${fetchCalls}).`);
  }
} finally {
  globalThis.fetch = originalFetch;
}

if (failures.length) {
  console.error("AI provider cooldown smoke failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log(
  JSON.stringify({
    check: "ai-provider-cooldown",
    ok: true,
    providerFetches: fetchCalls,
    behavior: "429 cooldown fails fast and streams local fallback without retrying provider",
  }),
);
