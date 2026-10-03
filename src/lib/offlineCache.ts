/**
 * Offline data cache.
 *
 * Pre-loads compact snapshots of the static data the user is most likely
 * to need without connectivity (substance wiki, mix-calculator data,
 * checklist, risks, emergency info). All data is bundled in source, so
 * "preload" mostly means: confirm the JS for those routes has been
 * fetched once and warm React-Query if applicable.
 *
 * For the Mix-Rechner / Substanzen / Risiken / Akute-Hilfe routes the
 * data is already statically imported from `src/lib/*.ts` — once the
 * JS chunk is in the browser cache, those screens work offline.
 *
 * This module also marks an "offline-ready" flag the UI can read.
 */
const READY_KEY = "rs_offline_ready_v1";
const READY_AT_KEY = "rs_offline_ready_at_v1";

const OFFLINE_ROUTES = [
  "/notfall",
  "/mix",
  "/akut",
  "/substances",
  "/substances/mdma",
  "/checkliste",
  "/aftercare",
  "/risks",
];

export function isOfflineReady(): boolean {
  if (typeof window === "undefined") return false;
  // Aktiver Service Worker = Kernseiten sind gespeichert.
  if (navigator.serviceWorker?.controller) return true;
  try {
    return localStorage.getItem(READY_KEY) === "1";
  } catch {
    return false;
  }
}

export function offlineReadyAt(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(READY_AT_KEY);
  } catch {
    return null;
  }
}

/**
 * Warm the route JS so each screen renders instantly + offline next time.
 * Called from the install-page button. Best-effort.
 */
export async function preloadOffline(
  onProgress?: (done: number, total: number) => void,
): Promise<boolean> {
  if (typeof window === "undefined") return false;
  const total = OFFLINE_ROUTES.length;
  let done = 0;
  let successful = 0;

  for (const path of OFFLINE_ROUTES) {
    try {
      // Läuft über den Service Worker (/sw.js): Er speichert die Seite samt
      // JS/CSS-Dateien, damit sie ohne Netz geöffnet werden kann.
      const res = await fetch(path, {
        credentials: "same-origin",
        headers: { Accept: "text/html" },
      });
      if (res.ok) successful++;
    } catch {
      /* offline mid-preload → nicht als erfolgreich markieren */
    }
    done++;
    onProgress?.(done, total);
  }

  const ready = successful === total;
  try {
    if (ready) {
      localStorage.setItem(READY_KEY, "1");
      localStorage.setItem(READY_AT_KEY, new Date().toISOString());
    } else {
      localStorage.removeItem(READY_KEY);
      localStorage.removeItem(READY_AT_KEY);
    }
  } catch {
    /* ignore */
  }

  return ready;
}

export const OFFLINE_PRELOAD_ROUTES = OFFLINE_ROUTES;
