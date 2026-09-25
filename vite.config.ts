// Plain TanStack Start + Vite config (no Lovable wrapper).
// Deployment: Nitro. On Vercel the `vercel` preset is picked automatically
// (or explicitly via NITRO_PRESET=vercel); locally Nitro defaults to node-server.
import { defineConfig, loadEnv } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { nitro } from "nitro/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsConfigPaths from "vite-tsconfig-paths";

export default defineConfig(({ command, mode }) => {
  // Vite exposes VITE_* from .env files and process.env automatically. As a convenience we
  // also accept the unprefixed server names (SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY) for the
  // public client config and derive the project ref from the URL. No hard-coded fallbacks:
  // missing values surface as a clear runtime error in src/integrations/supabase/client.ts.
  const env = loadEnv(mode, process.cwd(), "");
  const pick = (...keys: string[]) => keys.map((k) => process.env[k] || env[k]).find(Boolean);
  const supabaseUrl = pick("VITE_SUPABASE_URL", "SUPABASE_URL");
  const supabaseKey = pick(
    "VITE_SUPABASE_PUBLISHABLE_KEY",
    "SUPABASE_PUBLISHABLE_KEY",
    "SUPABASE_ANON_KEY",
  );
  const projectId =
    pick("VITE_SUPABASE_PROJECT_ID", "SUPABASE_PROJECT_ID") ||
    (supabaseUrl ? /^https:\/\/([a-z0-9]+)\.supabase\.co/i.exec(supabaseUrl)?.[1] : undefined);

  const define: Record<string, string> = {};
  if (supabaseUrl) define["import.meta.env.VITE_SUPABASE_URL"] = JSON.stringify(supabaseUrl);
  if (supabaseKey) {
    define["import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY"] = JSON.stringify(supabaseKey);
  }
  if (projectId) define["import.meta.env.VITE_SUPABASE_PROJECT_ID"] = JSON.stringify(projectId);

  const nitroPreset = process.env.NITRO_PRESET || (process.env.VERCEL ? "vercel" : undefined);

  return {
    define,
    server: { host: "::", port: 8080 },
    css: { transformer: "lightningcss" },
    resolve: {
      alias: { "@": `${process.cwd()}/src` },
      dedupe: [
        "react",
        "react-dom",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
        "@tanstack/react-query",
        "@tanstack/query-core",
      ],
    },
    optimizeDeps: {
      include: [
        "react",
        "react-dom",
        "react-dom/client",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
      ],
    },
    plugins: [
      tailwindcss(),
      tsConfigPaths({ projects: ["./tsconfig.json"] }),
      tanstackStart({
        importProtection: {
          behavior: "error",
          client: { files: ["**/server/**"], specifiers: ["server-only"] },
        },
      }),
      ...(command === "build" ? [nitro(nitroPreset ? { preset: nitroPreset } : {})] : []),
      viteReact(),
    ],
  };
});
