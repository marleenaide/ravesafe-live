/**
 * Datensparsame Nutzungsstatistik (ohne Cookies, ohne dauerhafte ID).
 * - Seitenaufrufe und wenige benannte Ereignisse (akut_coach, pwa_installed …).
 * - Der Browser speichert KEINE Kennung. Der Server bildet pro Tag eine
 *   anonyme Besuchs-Kennung aus einem geheimen, täglich wechselnden Schlüssel,
 *   IP-Adresse und User-Agent (gehasht, die IP selbst wird nicht gespeichert).
 *   Besuche lassen sich dadurch nicht über Tage hinweg verknüpfen.
 */

const LEGACY_SID_KEY = "rs_sid";

// Früher gesetzte dauerhafte Kennung entfernen.
if (typeof window !== "undefined") {
  try {
    window.localStorage.removeItem(LEGACY_SID_KEY);
  } catch {
    /* ignore */
  }
}

function send(body: Record<string, unknown>): void {
  if (typeof window === "undefined") return;
  try {
    const payload = JSON.stringify(body);
    const url = "/api/public/track";
    if (navigator.sendBeacon) {
      const blob = new Blob([payload], { type: "application/json" });
      navigator.sendBeacon(url, blob);
      return;
    }
    void fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      keepalive: true,
    }).catch(() => {});
  } catch {
    /* swallow */
  }
}

let lastPath = "";

const INTERNAL_KEY = "rs_internal";

/** Admin-Browser und automatisierte Browser markieren (für saubere Statistik). */
function flags(path?: string): { int?: boolean; wd?: boolean } {
  const f: { int?: boolean; wd?: boolean } = {};
  try {
    if (path && path.startsWith("/admin")) window.localStorage.setItem(INTERNAL_KEY, "1");
    if (window.localStorage.getItem(INTERNAL_KEY) === "1") f.int = true;
  } catch {
    /* ignore */
  }
  if (typeof navigator !== "undefined" && navigator.webdriver) f.wd = true;
  return f;
}

/** Nur die Herkunfts-Domain externer Verweise, keine vollständige URL. */
function referrerHost(): string {
  if (typeof document === "undefined" || !document.referrer) return "";
  try {
    const u = new URL(document.referrer);
    return u.host === window.location.host ? "" : u.host;
  } catch {
    return "";
  }
}

export function trackPageView(path: string): void {
  if (!path || path === lastPath) return;
  lastPath = path;
  // Strip query/hash so analytics stays compact.
  const clean = path.split("?")[0].split("#")[0];
  send({ type: "pageview", path: clean, ref: referrerHost(), ...flags(clean) });
}

export function trackEvent(event: string, detail?: string): void {
  if (!event) return;
  send({ type: "event", event, detail, ...flags() });
}
