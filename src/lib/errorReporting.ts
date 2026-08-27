/**
 * Zentrales Fehler-Reporting (Client).
 *
 * Erfasst automatisch:
 *  - unbehandelte Exceptions (window.onerror)
 *  - unbehandelte Promise-Rejections
 *  - fehlgeschlagene Requests (fetch: Netzwerkfehler + HTTP >= 500 / 4xx auf eigene APIs)
 *  - manuell gemeldete Fehler via captureError()
 *
 * Jeder Report trägt einen Release-Tag (APP_RELEASE) und die Umgebung,
 * damit Regressionen einem konkreten Deployment zugeordnet werden können.
 * Die Daten landen serverseitig in `error_events` (nur im Admin-Bereich sichtbar).
 */

import { APP_ENVIRONMENT, APP_RELEASE } from "./release";

const ENDPOINT = "/api/public/report-error";
const SID_KEY = "rs_sid";
const MAX_PER_SESSION = 25;
const DEDUPE_MS = 60_000;

let installed = false;
let sent = 0;
const seen = new Map<string, number>();

export type ErrorReport = {
  level?: "error" | "warning";
  kind?: "exception" | "unhandledrejection" | "request" | "manual" | "react";
  message: string;
  stack?: string | null;
  statusCode?: number | null;
  requestUrl?: string | null;
  context?: Record<string, unknown> | null;
};

function sessionId(): string | null {
  try {
    return localStorage.getItem(SID_KEY);
  } catch {
    return null;
  }
}

function fingerprint(r: ErrorReport): string {
  const firstFrame = (r.stack || "").split("\n").find((l) => l.includes("http")) ?? "";
  return [r.kind ?? "exception", r.message.slice(0, 120), firstFrame.slice(0, 120)]
    .join("|")
    .slice(0, 300);
}

function shouldSend(fp: string): boolean {
  if (sent >= MAX_PER_SESSION) return false;
  const now = Date.now();
  const last = seen.get(fp);
  if (last && now - last < DEDUPE_MS) return false;
  seen.set(fp, now);
  sent += 1;
  return true;
}

function normalize(value: unknown): { message: string; stack: string | null } {
  if (value instanceof Error) {
    return { message: value.message || value.name || "Error", stack: value.stack ?? null };
  }
  if (typeof value === "string") return { message: value, stack: null };
  try {
    return { message: JSON.stringify(value).slice(0, 500), stack: null };
  } catch {
    return { message: String(value), stack: null };
  }
}

/** Meldet einen Fehler an das zentrale Reporting. Wirft nie. */
export function captureError(error: unknown, report: Partial<ErrorReport> = {}): void {
  if (typeof window === "undefined") return;
  try {
    const { message, stack } = normalize(error);
    const full: ErrorReport = {
      level: "error",
      kind: "manual",
      ...report,
      message: (report.message || message || "Unknown error").slice(0, 500),
      stack: (report.stack ?? stack)?.slice(0, 4000) ?? null,
    };
    const fp = fingerprint(full);
    if (!shouldSend(fp)) return;

    const payload = JSON.stringify({
      fingerprint: fp,
      level: full.level,
      kind: full.kind,
      message: full.message,
      stack: full.stack,
      statusCode: full.statusCode ?? null,
      requestUrl: full.requestUrl ?? null,
      context: full.context ?? null,
      path: window.location.pathname + window.location.search,
      release: APP_RELEASE,
      environment: APP_ENVIRONMENT,
      sid: sessionId(),
    });

    if (navigator.sendBeacon) {
      navigator.sendBeacon(ENDPOINT, new Blob([payload], { type: "application/json" }));
      return;
    }
    void fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      keepalive: true,
    }).catch(() => {});
  } catch {
    /* Reporting darf die App nie brechen */
  }
}

function sameOriginPath(input: RequestInfo | URL): string | null {
  try {
    const url = new URL(
      typeof input === "string" ? input : input instanceof URL ? input.href : input.url,
      window.location.origin,
    );
    return url.origin === window.location.origin ? url.pathname : null;
  } catch {
    return null;
  }
}

function instrumentFetch(): void {
  const original = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const path = sameOriginPath(input);
    // Das Reporting selbst niemals instrumentieren (Endlosschleifen).
    if (path === ENDPOINT) return original(input, init);
    try {
      const res = await original(input, init);
      if (path && res.status >= 500) {
        captureError(new Error(`Request failed: ${res.status} ${path}`), {
          kind: "request",
          statusCode: res.status,
          requestUrl: path,
        });
      }
      return res;
    } catch (err) {
      if (path) {
        captureError(err, {
          kind: "request",
          message: `Network error: ${path}`,
          requestUrl: path,
        });
      }
      throw err;
    }
  };
}

/** Einmalig beim App-Start aufrufen. */
export function initErrorReporting(): void {
  if (installed || typeof window === "undefined") return;
  installed = true;

  window.addEventListener("error", (event) => {
    const e = event as ErrorEvent;
    captureError(e.error ?? e.message, {
      kind: "exception",
      context: e.filename ? { file: e.filename, line: e.lineno, col: e.colno } : null,
    });
  });

  window.addEventListener("unhandledrejection", (event) => {
    captureError((event as PromiseRejectionEvent).reason, { kind: "unhandledrejection" });
  });

  instrumentFetch();
}
