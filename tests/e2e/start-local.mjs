import { createServer } from "node:http";
import { randomBytes, randomUUID, createHash } from "node:crypto";
import { spawn } from "node:child_process";

const secret = () => randomBytes(32).toString("base64url");
const serviceKey = secret();
const publicKey = secret();

function send(res, status, value, headers = {}) {
  res.writeHead(status, { "content-type": "application/json", ...headers });
  res.end(value === undefined ? "" : JSON.stringify(value));
}

const grants = new Map();
const code = secret();
let change,
  write,
  fail = false;
const control = process.env.E2E_CONTROL;
if (!control) throw new Error("Missing ephemeral test control");
const hash = (value) => createHash("sha256").update(value).digest("hex");
async function json(req) {
  let body = "";
  for await (const part of req) body += part;
  return JSON.parse(body || "{}");
}

const api = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://127.0.0.1:54329");
  const origin = String(req.headers.origin ?? "");

  if (url.pathname === "/fixture") {
    if (origin || req.method !== "POST" || req.headers.authorization !== "Bearer " + control)
      return send(res, 403, {});
    const { role, action, id } = await json(req);
    if (action === "grant") {
      const token = secret(),
        id = randomUUID();
      grants.clear();
      write = null;
      fail = false;
      grants.set(id, {
        id,
        role,
        token_hash: hash(token),
        revoked: false,
        expires_at: new Date(Date.now() + 180000).toISOString(),
      });
      change = {
        id: randomUUID(),
        target: "text.fixture",
        tool: "set_text",
        summary: "Teständerung",
        old_value: "vorher",
        new_value: "nachher",
        reverted: false,
        created_at: new Date().toISOString(),
      };
      return send(res, 200, { token, id, code });
    }
    if (action === "fail") fail = true;
    if (action === "revoke" && grants.has(id)) grants.get(id).revoked = true;
    if (action === "expire" && grants.has(id))
      grants.get(id).expires_at = new Date(0).toISOString();
    if (action === "clear") grants.clear();
    return send(res, 200, { write });
  }
  const table = url.pathname.split("/").at(-1);
  const admin = req.headers.apikey === serviceKey;
  if (admin && table === "admin_device_tokens") {
    if (req.method === "PATCH") return send(res, 200, []);
    const rows = [...grants.values()].filter((r) =>
      ["id", "token_hash"].every(
        (k) => !url.searchParams.has(k) || url.searchParams.get(k) === "eq." + r[k],
      ),
    );
    return send(
      res,
      200,
      rows.map(({ id, role, expires_at, revoked }) => ({ id, role, expires_at, revoked })),
    );
  }
  if (admin && table === "admin_change_log") {
    if (req.method === "PATCH") {
      change.reverted = true;
      return send(res, 200, []);
    }
    return send(
      res,
      200,
      change && !change.reverted && !url.searchParams.has("created_at") ? [change] : [],
    );
  }
  if (admin && table === "ui_texts" && req.method === "POST") {
    await new Promise((resolve) => setTimeout(resolve, 450));
    if (fail) {
      fail = false;
      return send(res, 400, { message: "Testfehler beim Speichern" });
    }
    write = (await json(req)).value;
    return send(res, 200, []);
  }
  if (admin && table === "admin_analytics") {
    const now = new Date().toISOString();
    return send(res, 200, {
      from: now,
      to: now,
      totals: {
        views: 0,
        visitors: 0,
        visits: 0,
        bounces: 0,
        avg_visit_seconds: 0,
        returning_legacy: 0,
        legacy_visitors: 0,
        views_without_id: 0,
      },
      excluded: { internal: 0, bot: 0 },
      daily: [],
      sources: {},
      referrers: [],
      pages: [],
      substance_pages: [],
      mix_pages: [],
      entry_pages: [],
      countries: [],
      devices: {},
      features: {
        marleen_chat: 0,
        marleen_chat_visitors: 0,
        mix_check: 0,
        akut_coach: 0,
        voice_start: 0,
        akut_page_views: 0,
        chat_page_views: 0,
        mix_page_views: 0,
        pwa_installed: 0,
        pwa_standalone_open: 0,
        by_type: {},
      },
    });
  }
  if (origin) {
    res.setHeader("access-control-allow-origin", origin);
    res.setHeader("access-control-allow-credentials", "true");
    res.setHeader(
      "access-control-allow-headers",
      "authorization, apikey, content-type, x-client-info, prefer, accept-profile, content-profile",
    );
    res.setHeader("access-control-allow-methods", "GET, POST, PATCH, DELETE, HEAD, OPTIONS");
  }

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  if (url.pathname.startsWith("/auth/v1/")) {
    send(res, 401, { message: "No E2E user session" });
    return;
  }

  if (url.pathname.startsWith("/rest/v1/rpc/")) {
    send(res, 200, null);
    return;
  }

  if (url.pathname.startsWith("/rest/v1/")) {
    if (req.method === "HEAD") {
      res.writeHead(200, { "content-range": "*/0" });
      res.end();
      return;
    }
    send(res, 200, [], { "content-range": "*/0" });
    return;
  }

  send(res, 404, { message: "not found" });
});

await new Promise((resolve) => api.listen(54329, "127.0.0.1", resolve));

const env = {
  PATH: process.env.PATH,
  HOME: process.env.HOME,
  NODE_ENV: "test",
  ADMIN_ACCESS_KEY: code,
  ADMIN_SESSION_SECRET: secret(),
  SUPABASE_URL: "http://127.0.0.1:54329",
  SUPABASE_SERVICE_ROLE_KEY: serviceKey,
  VITE_SUPABASE_URL: "http://127.0.0.1:54329",
  VITE_SUPABASE_PUBLISHABLE_KEY: publicKey,
};

for (const key of [
  "GROQ_API_KEY",
  "GEMINI_API_KEY",
  "GITHUB_TOKEN",
  "VERCEL_API_TOKEN",
  "AI_GATEWAY_API_KEY",
  "OPENAI_API_KEY",
]) {
  delete env[key];
}

const app = spawn(
  process.execPath,
  ["node_modules/vite/bin/vite.js", "--host", "127.0.0.1", "--port", "4173", "--strictPort"],
  { env, stdio: "inherit" },
);

let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  app.kill("SIGTERM");
  api.close(() => process.exit(code));
  setTimeout(() => process.exit(code), 2000).unref();
}

process.on("SIGTERM", () => stop(0));
process.on("SIGINT", () => stop(0));
app.on("exit", (code) => {
  if (!stopping) stop(code ?? 1);
});
