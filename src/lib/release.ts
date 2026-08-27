/**
 * Release-Tag & Umgebung für das zentrale Fehler-Reporting.
 * Der Wert wird zur Build-Zeit in `vite.config.ts` gesetzt
 * (Commit-SHA falls verfügbar, sonst Build-Zeitstempel).
 */

const RAW_RELEASE =
  (typeof import.meta !== "undefined" &&
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env
      ?.VITE_APP_RELEASE) ||
  "";

export const APP_RELEASE: string = RAW_RELEASE || "dev";

export const APP_ENVIRONMENT: string = (() => {
  if (typeof window === "undefined") return "server";
  const host = window.location.hostname;
  if (host === "localhost" || host === "127.0.0.1") return "development";
  if (host.includes("id-preview") || host.endsWith("-dev.lovable.app")) return "preview";
  return "production";
})();
