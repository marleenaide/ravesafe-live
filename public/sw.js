/* RaveSafe Service Worker — Offline-Zugriff auf Notfall, Mix-Check & Wiki.
 *
 * Strategie:
 * - Seiten (HTML): Netzwerk zuerst (max. 4 s), sonst letzte gespeicherte Version,
 *   sonst die statische Notfallseite /offline.html.
 * - /assets/* (gehashte JS/CSS-Dateien): Cache zuerst — ändern sich nie.
 * - Sonstige statische Dateien (Icons, Fonts, Bilder): Cache, im Hintergrund aktualisieren.
 * - API, Serverfunktionen, Admin und fremde Domains: nie angefasst.
 */
const VERSION = "v3-language";
const PAGES = `rs-pages-${VERSION}`;
const ASSETS = `rs-assets-${VERSION}`;
const STATIC = `rs-static-${VERSION}`;
const OFFLINE_URL = "/offline.html";

// Wichtigste Seiten für Festivals mit schlechtem Netz.
const CORE_PAGES = [
  "/festival",
  "/notfall",
  "/mix",
  "/akut",
  "/",
  "/substances",
  "/substances/mdma",
  "/mix/alkohol-mdma",
  "/checkliste",
  "/aftercare",
];

const SKIP = [
  /^\/api\//,
  /^\/_serverFn/,
  /^\/_server/,
  /^\/admin/,
  /^\/_vercel/,
  /^\/sw\.js$/,
  /^\/mcp/,
];

async function cacheAssetsFromHtml(html) {
  const cache = await caches.open(ASSETS);
  const urls = new Set();
  const re = /(?:src|href)="(\/assets\/[^"]+)"/g;
  let m;
  while ((m = re.exec(html))) urls.add(m[1]);
  await Promise.all(
    [...urls].map(async (u) => {
      if (await cache.match(u)) return;
      try {
        const res = await fetch(u);
        if (res.ok) await cache.put(u, res);
      } catch {
        /* offline während Installation — später beim Surfen */
      }
    }),
  );
}

async function cachePage(path) {
  try {
    const res = await fetch(path, { cache: "reload", credentials: "same-origin" });
    if (!res.ok) return;
    const html = await res.clone().text();
    const cache = await caches.open(PAGES);
    await cache.put(path, res);
    await cacheAssetsFromHtml(html);
  } catch {
    /* ignore */
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const s = await caches.open(STATIC);
      await s.addAll([OFFLINE_URL, "/manifest.webmanifest", "/icon-192.png"]).catch(() => {});
      for (const p of CORE_PAGES) await cachePage(p);
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([PAGES, ASSETS, STATIC]);
      for (const k of await caches.keys()) if (!keep.has(k)) await caches.delete(k);
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "rs-precache") {
    event.waitUntil(
      (async () => {
        for (const p of CORE_PAGES) await cachePage(p);
        event.source && event.source.postMessage({ type: "rs-precache-done" });
      })(),
    );
  }
});

function timeout(ms) {
  return new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms));
}

function shouldUseCachedPage(status) {
  return status === 402 || status === 408 || status === 425 || status === 429 || status >= 500;
}

async function cachedPageOrOffline(cache, path) {
  return (
    (await cache.match(path)) ||
    (await caches.match(OFFLINE_URL)) ||
    new Response("Offline", { status: 503, headers: { "Content-Type": "text/plain" } })
  );
}

async function handlePage(request, path) {
  const cache = await caches.open(PAGES);
  try {
    const res = await Promise.race([fetch(request), timeout(4000)]);
    if (res && res.ok && res.type === "basic") {
      const copy = res.clone();
      // Aktuelle Version merken (ohne Query), Assets dazu im Hintergrund.
      copy
        .text()
        .then((html) => {
          const headers = new Headers(res.headers);
          headers.delete("content-encoding");
          headers.delete("content-length");
          cache.put(path, new Response(html, { status: 200, headers }));
          return cacheAssetsFromHtml(html);
        })
        .catch(() => {});
      return res;
    }

    // Hosting-/Rate-Limit-/Serverfehler sind echte Ausfallzustände, auch wenn
    // fetch() technisch erfolgreich aufgelöst wurde. In diesem Fall lieber die
    // letzte lokal gespeicherte Seite als eine Provider-Fehlerseite zeigen.
    if (res && shouldUseCachedPage(res.status)) {
      const fallback = await cache.match(path);
      return fallback || (await caches.match(OFFLINE_URL)) || res;
    }

    return res;
  } catch {
    return cachedPageOrOffline(cache, path);
  }
}

async function handleAsset(request) {
  const cache = await caches.open(ASSETS);
  const hit = await cache.match(request.url.replace(self.location.origin, ""));
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) cache.put(new URL(request.url).pathname, res.clone());
  return res;
}

async function handleStatic(request) {
  const cache = await caches.open(STATIC);
  const hit = await cache.match(request);
  const net = fetch(request)
    .then((res) => {
      if (res.ok && res.type === "basic") cache.put(request, res.clone());
      return res;
    })
    .catch(() => undefined);
  return hit || (await net) || new Response("", { status: 504 });
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (SKIP.some((r) => r.test(url.pathname))) return;

  const accept = req.headers.get("accept") || "";
  if (req.mode === "navigate" || (accept.includes("text/html") && !url.pathname.includes("."))) {
    event.respondWith(handlePage(req, url.pathname));
    return;
  }
  if (url.pathname.startsWith("/assets/")) {
    event.respondWith(handleAsset(req));
    return;
  }
  if (/\.(png|jpe?g|webp|svg|ico|woff2?|ttf|webmanifest|txt)$/.test(url.pathname)) {
    event.respondWith(handleStatic(req));
  }
});
