export type PublicRuntimeConfig = {
  supabaseUrl?: string;
  supabasePublishableKey?: string;
  supabaseProjectId?: string;
  githubRepo?: string;
  vercelTelemetry?: boolean;
};

declare global {
  // Public values only. Never place service-role keys, admin credentials or AI keys here.
  // eslint-disable-next-line no-var
  var __RAVESAFE_PUBLIC_CONFIG__: PublicRuntimeConfig | undefined;
}

function clean(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function projectRefFromUrl(url: string | undefined): string | undefined {
  return url ? /^https:\/\/([a-z0-9]+)\.supabase\.co/i.exec(url)?.[1] : undefined;
}

export function readPublicRuntimeConfig(): PublicRuntimeConfig {
  const injected =
    typeof globalThis !== "undefined" ? globalThis.__RAVESAFE_PUBLIC_CONFIG__ : undefined;
  const serverEnv = typeof process !== "undefined" ? process.env : undefined;

  const supabaseUrl =
    clean(injected?.supabaseUrl) ||
    clean(serverEnv?.SUPABASE_URL) ||
    clean(serverEnv?.VITE_SUPABASE_URL) ||
    clean(import.meta.env.VITE_SUPABASE_URL);

  const supabasePublishableKey =
    clean(injected?.supabasePublishableKey) ||
    clean(serverEnv?.SUPABASE_PUBLISHABLE_KEY) ||
    clean(serverEnv?.VITE_SUPABASE_PUBLISHABLE_KEY) ||
    clean(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY);

  const supabaseProjectId =
    clean(injected?.supabaseProjectId) ||
    clean(serverEnv?.SUPABASE_PROJECT_ID) ||
    clean(serverEnv?.VITE_SUPABASE_PROJECT_ID) ||
    clean(import.meta.env.VITE_SUPABASE_PROJECT_ID) ||
    projectRefFromUrl(supabaseUrl);

  const githubRepo =
    clean(injected?.githubRepo) ||
    clean(serverEnv?.VITE_GITHUB_REPO) ||
    clean(import.meta.env.VITE_GITHUB_REPO);

  const telemetryRaw =
    injected?.vercelTelemetry ??
    clean(serverEnv?.VITE_ENABLE_VERCEL_ANALYTICS) ??
    clean(import.meta.env.VITE_ENABLE_VERCEL_ANALYTICS) ??
    (serverEnv?.VERCEL ? "true" : "false");

  return {
    supabaseUrl,
    supabasePublishableKey,
    supabaseProjectId,
    githubRepo,
    vercelTelemetry: telemetryRaw === true || telemetryRaw === "true",
  };
}

export function publicRuntimeConfigScript(): string {
  const json = JSON.stringify(readPublicRuntimeConfig())
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");

  return `globalThis.__RAVESAFE_PUBLIC_CONFIG__=${json};`;
}
