// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - tanstackStart, viteReact, tailwindcss, tsConfigPaths, cloudflare (build-only),
//     componentTagger (dev-only), VITE_* env injection, @ path alias, React/TanStack dedupe,
//     error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... } }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { loadEnv } from "vite";

// The Lovable plugin already injects VITE_* vars into import.meta.env. As a safety net
// (e.g. after workspace migrations or stale build caches where that injection fails),
// resolve the public Supabase values at build time from whatever source is available:
// actual process.env first, then the local .env file via loadEnv. Only publishable/anon
// values — safe for client bundles. Crucially, we only emit a `define` entry when we
// actually resolve a non-empty value, so we never clobber the Lovable plugin's own
// injection with an empty string.
const env = loadEnv(process.env.NODE_ENV ?? "production", process.cwd(), "");
// Last-resort literals: publishable/anon values only (safe in client bundles).
const FALLBACK_URL = "https://dwvpujeoglrxomrpcwdn.supabase.co";
const FALLBACK_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImR3dnB1amVvZ2xyeG9tcnBjd2RuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkzNzcxNjgsImV4cCI6MjA5NDk1MzE2OH0.377Fs5s1_D_G3wnkPqlvajI0t39nQOm5feMiiTUbCU0";
const publicBackendUrl =
  process.env.VITE_SUPABASE_URL ||
  env.VITE_SUPABASE_URL ||
  process.env.SUPABASE_URL ||
  env.SUPABASE_URL ||
  FALLBACK_URL;
const publicBackendKey =
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  env.SUPABASE_PUBLISHABLE_KEY ||
  FALLBACK_KEY;

const defineEntries: Record<string, string> = {};
if (publicBackendUrl) {
  defineEntries["import.meta.env.VITE_SUPABASE_URL"] = JSON.stringify(publicBackendUrl);
}
if (publicBackendKey) {
  defineEntries["import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY"] = JSON.stringify(publicBackendKey);
}

export default defineConfig({
  vite: {
    define: defineEntries,
    ssr: { external: ["cloudflare:workers"] },
    build: { rollupOptions: { external: ["cloudflare:workers"] } },
  },
});
