// Plain TanStack Start + Vite config.
// Deployment: Nitro. Vercel uses the `vercel` preset automatically; every other
// provider defaults to the portable `node-server` preset unless NITRO_PRESET overrides it.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { defineConfig, loadEnv } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { nitro } from "nitro/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsConfigPaths from "vite-tsconfig-paths";

// Sicherheits-Header für alle Antworten (SSR, API und statische Dateien).
// CSP: alles, was die Seite tatsächlich lädt — eigene Assets, Supabase (REST/Auth/
// Realtime), Gemini-Live-Sprachmodus (WebSocket zu Google), Vercel Analytics/Speed
// Provider-unabhängige APIs. 'unsafe-inline' für Skripte ist nötig, weil
// TanStack Start die SSR-Hydration-Daten als Inline-Skript ausliefert.
const SUPABASE_HOST = "kgwefsnmprekxcxyxrdn.supabase.co";
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  [
    "connect-src 'self'",
    `https://${SUPABASE_HOST}`,
    `wss://${SUPABASE_HOST}`,
    "https://*.supabase.co",
    "wss://*.supabase.co",
    "wss://generativelanguage.googleapis.com",
  ].join(" "),
  "media-src 'self' blob: data:",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "frame-src 'self'",
  "frame-ancestors 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "upgrade-insecure-requests",
].join("; ");

function checkoutGitSha() {
  try {
    return execFileSync("git", ["rev-parse", "HEAD"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return undefined;
  }
}

function uploadedReleaseSha() {
  try {
    return readFileSync(".ravesafe-release", "utf8").trim();
  } catch {
    return undefined;
  }
}

const SECURITY_HEADERS: Record<string, string> = {
  "Content-Security-Policy": CSP,
  "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
  "X-Frame-Options": "SAMEORIGIN",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  // Mikrofon bleibt für den Sprachmodus (nur eigene Seite) erlaubt.
  "Permissions-Policy":
    "microphone=(self), camera=(), geolocation=(), payment=(), usb=(), interest-cohort=(), browsing-topics=()",
  "Cross-Origin-Opener-Policy": "same-origin",
};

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

  const releaseCandidate =
    pick("RAVESAFE_BUILD_SHA", "VERCEL_GIT_COMMIT_SHA", "RAILWAY_GIT_COMMIT_SHA", "GITHUB_SHA") ||
    checkoutGitSha() ||
    uploadedReleaseSha();
  const releaseSha =
    releaseCandidate && /^[0-9a-f]{7,40}$/i.test(releaseCandidate)
      ? releaseCandidate.toLowerCase()
      : undefined;
  const responseHeaders = releaseSha
    ? { ...SECURITY_HEADERS, "X-RaveSafe-Release": releaseSha }
    : SECURITY_HEADERS;

  const isVercel = Boolean(process.env.VERCEL);
  const nitroPreset = process.env.NITRO_PRESET || (isVercel ? "vercel" : "node-server");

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
      ...(command === "build"
        ? [
            nitro({
              preset: nitroPreset,
              ...(isVercel
                ? {
                    // Serverfunktionen in Frankfurt (nahe an Supabase eu-central-1, EU-Verarbeitung).
                    vercel: { functions: { regions: ["fra1"] } },
                  }
                : {}),
              routeRules: {
                "/**": { headers: responseHeaders },
                "/sw.js": {
                  headers: {
                    ...responseHeaders,
                    "Cache-Control": "no-cache, max-age=0",
                    "Service-Worker-Allowed": "/",
                  },
                },
                "/fonts/**": {
                  headers: { "Cache-Control": "public, max-age=31536000, immutable" },
                },
              },
            }),
          ]
        : []),
      viteReact(),
    ],
  };
});
