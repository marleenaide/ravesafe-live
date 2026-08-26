// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - tanstackStart, viteReact, tailwindcss, tsConfigPaths, cloudflare (build-only),
//     componentTagger (dev-only), VITE_* env injection, @ path alias, React/TanStack dedupe,
//     error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... } }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { loadEnv } from "vite";

// Lovable's own VITE_* injection can fail to reach import.meta.env after workspace
// migrations or stale build caches. This define fallback resolves the public Supabase
// values at build time from whatever source is available: actual process.env first,
// then the .env file via loadEnv. Only publishable/anon values — safe for client bundles.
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

export default defineConfig({
  vite: {
    define: {
      "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(publicBackendUrl),
      "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify(publicBackendKey),
    },
    ssr: { external: ["cloudflare:workers"] },
    build: { rollupOptions: { external: ["cloudflare:workers"] } },
  },
});
