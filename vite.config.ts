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
const publicBackendUrl =
  process.env.VITE_SUPABASE_URL ??
  env.VITE_SUPABASE_URL ??
  process.env.SUPABASE_URL ??
  env.SUPABASE_URL ??
  "";
const publicBackendKey =
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ??
  env.VITE_SUPABASE_PUBLISHABLE_KEY ??
  process.env.SUPABASE_PUBLISHABLE_KEY ??
  env.SUPABASE_PUBLISHABLE_KEY ??
  "";

// Release-Tag fuer das zentrale Fehler-Reporting: Commit-SHA falls verfuegbar,
// sonst ein Build-Zeitstempel. Erlaubt es, Fehler einem Deployment zuzuordnen.
const appRelease =
  process.env.VITE_APP_RELEASE ||
  process.env.CF_PAGES_COMMIT_SHA ||
  process.env.GITHUB_SHA ||
  env.VITE_APP_RELEASE ||
  `build-${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "")}`;

const defineEntries: Record<string, string> = {
  "import.meta.env.VITE_APP_RELEASE": JSON.stringify(appRelease.slice(0, 40)),
};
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
