#!/usr/bin/env node

const base = (process.env.RAVESAFE_SMOKE_URL || "https://ravesafe.app").replace(/\/$/, "");
const routes = [
  "/",
  "/wissen",
  "/substances",
  "/mix",
  "/notfall",
  "/reagenztest",
  "/safety-plan",
  "/tolerance",
  "/stats",
  "/admin/login",
];

const timeoutMs = Number(process.env.RAVESAFE_SMOKE_TIMEOUT_MS || 15000);
const failures = [];

async function check(path) {
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(base + path, {
      redirect: "manual",
      signal: controller.signal,
      headers: { "User-Agent": "RaveSafe-Production-Smoke/1.0" },
    });
    const latency = Date.now() - started;
    const ok = res.status >= 200 && res.status < 400;
    console.log(
      JSON.stringify({
        check: "route",
        path,
        status: res.status,
        latency_ms: latency,
        ok,
      }),
    );
    if (!ok) failures.push({ path, status: res.status });
  } catch (error) {
    failures.push({ path, error: error instanceof Error ? error.message : String(error) });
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
