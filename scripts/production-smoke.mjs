#!/usr/bin/env node

const base = (process.env.RAVESAFE_SMOKE_URL || "https://ravesafe.app").replace(/\/$/, "");
const expectedRelease = (process.env.RAVESAFE_EXPECTED_RELEASE || "").trim().toLowerCase();
const requireReleaseHeader = process.env.RAVESAFE_REQUIRE_RELEASE_HEADER === "1";
const routes = [
  {
    path: "/",
    mustInclude: ["RaveSafe"],
    headers: expectedRelease ? { "x-ravesafe-release": expectedRelease } : {},
  },
  { path: "/wissen", mustInclude: ["Methodik", "Evidenz"] },
  { path: "/substances" },
  { path: "/substances/lsd", mustInclude: ["Wirkungsverlauf"] },
  { path: "/mix", mustInclude: ["Mix"] },
  { path: "/festival", mustInclude: ["112 anrufen"] },
  { path: "/notfall", mustInclude: ["112"] },
  { path: "/offline.html", mustInclude: ["Offline-Notfallhilfe", "112 anrufen"] },
  {
    path: "/sw.js",
    mustInclude: ["shouldUseCachedPage", "status === 402"],
    headers: { "service-worker-allowed": "/" },
  },
  { path: "/reagenztest" },
  { path: "/safety-plan" },
  { path: "/tolerance" },
  { path: "/stats" },
  { path: "/chat", mustInclude: ["Marleen", "Marleen 2.0", "Situationsabhängig"] },
  {
    path: "/admin",
    mustInclude: ["Prüfe Admin-Sitzung", "noindex,nofollow"],
    headers: {
      "x-content-type-options": "nosniff",
      "x-frame-options": "SAMEORIGIN",
      "content-security-policy": "object-src 'none'",
    },
  },
];

const timeoutMs = Number(process.env.RAVESAFE_SMOKE_TIMEOUT_MS || 15000);
const failures = [];

function fail(path, reason, detail) {
  failures.push({ path, reason, detail });
}

async function check(route) {
  const { path, mustInclude = [], headers = {} } = route;
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(base + path, {
      redirect: "manual",
      signal: controller.signal,
      headers: { "User-Agent": "RaveSafe-Production-Smoke/1.1" },
    });

    const latency = Date.now() - started;
    const statusOk = res.status >= 200 && res.status < 400;
    const body = mustInclude.length ? await res.text() : "";

    const missingContent = mustInclude.filter((needle) => !body.includes(needle));
    const release =
      path === "/" ? (res.headers.get("x-ravesafe-release") || "").trim().toLowerCase() : "";
    const releaseHeaderInvalid =
      path === "/" &&
      (expectedRelease || requireReleaseHeader) &&
      !/^[0-9a-f]{7,40}$/.test(release);
    const headerFailures = Object.entries(headers).flatMap(([name, expected]) => {
      const actual = res.headers.get(name) || "";
      return actual.toLowerCase().includes(expected.toLowerCase())
        ? []
        : [{ name, expected, actual: actual || "(missing)" }];
    });

    const ok =
      statusOk &&
      missingContent.length === 0 &&
      headerFailures.length === 0 &&
      !releaseHeaderInvalid;

    console.log(
      JSON.stringify({
        check: "route",
        path,
        status: res.status,
        latency_ms: latency,
        content_assertions: mustInclude.length,
        header_assertions: Object.keys(headers).length,
        release: path === "/" ? release || null : undefined,
        ok,
      }),
    );

    if (!statusOk) fail(path, "status", res.status);
    if (missingContent.length) fail(path, "content", missingContent);
    if (headerFailures.length) fail(path, "headers", headerFailures);
    if (releaseHeaderInvalid) {
      fail(path, "release_header", release || "(missing or malformed)");
    }
  } catch (error) {
    fail(path, "request", error instanceof Error ? error.message : String(error));
    console.error(JSON.stringify({ check: "route", path, ok: false, error: String(error) }));
  } finally {
    clearTimeout(timer);
  }
}

for (const route of routes) await check(route);

if (failures.length) {
  console.error(JSON.stringify({ check: "summary", ok: false, failures }));
  process.exit(1);
}

console.log(JSON.stringify({ check: "summary", ok: true, routes: routes.length }));
