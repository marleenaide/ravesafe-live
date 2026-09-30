import { createHash, randomBytes, randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { spawn } from "node:child_process";

const secret = () => randomBytes(32).toString("base64url");
const serviceKey = secret();
const publicKey = secret();
const adminCode = String(Math.floor(100000 + Math.random() * 900000));
const grants = [];
const mutations = [];
const now = () => new Date().toISOString();

const tables = {
  admin_change_log: [],
  admin_passkey_challenges: [],
  admin_passkeys: [],
  admin_recovery_codes: [],
  admin_repository_settings: [],
  admin_secrets: [],
  ai_settings: [
    {
      id: "default",
      enabled: true,
      model: "test-model",
      temperature: 0.2,
      max_messages: 20,
      rate_limit_per_min: 10,
      updated_at: now(),
    },
  ],
  feature_flags: [
    {
      key: "about",
      page: "about",
      label: "Über RaveSafe",
      description: "E2E-Testseite",
      enabled: true,
      updated_at: now(),
    },
  ],
  interaction_overrides: [],
  page_views: [],
  post_submissions: [],
  posts: [],
  site_content: [{ key: "about_intro", content: "E2E Inhalt", updated_at: now() }],
  site_theme: [],
  substance_overrides: [],
  ui_texts: [
    {
      key: "e2e.heading",
      value: "Testüberschrift",
      description: "E2E",
      category: "test",
      updated_at: now(),
    },
  ],
  usage_events: [],
  user_roles: [],
};

function hashToken(token) {
  return createHash("sha256").update(token.trim()).digest("hex");
}

function eqValue(value) {
  return value?.startsWith("eq.") ? decodeURIComponent(value.slice(3)) : null;
}

function matches(row, search) {
  for (const [key, value] of search.entries()) {
    if (["select", "order", "limit", "offset", "on_conflict"].includes(key)) continue;
    const eq = eqValue(value);
    if (eq !== null && String(row[key]) !== eq) return false;
  }
  return true;
}

function bodyForObjectRequest(req, rows) {
  const accept = String(req.headers.accept ?? "");
  return accept.includes("application/vnd.pgrst.object+json") ? (rows[0] ?? null) : rows;
}

function send(res, status, value, headers = {}) {
  res.writeHead(status, { "content-type": "application/json", ...headers });
  res.end(value === undefined ? "" : JSON.stringify(value));
}

async function readJson(req) {
  let raw = "";
  for await (const chunk of req) raw += chunk;
  return raw ? JSON.parse(raw) : {};
}

const api = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://127.0.0.1:54329");
  const origin = String(req.headers.origin ?? "");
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

  if (url.pathname === "/__fixture/grant" && req.method === "POST") {
    const input = await readJson(req);
    if (!["ceo", "tech", "editor", "viewer"].includes(input.role)) {
      send(res, 400, { error: "invalid role" });
      return;
    }
    const token = secret();
    const row = {
      id: randomUUID(),
      label: `E2E ${input.role}`,
      token_hash: hashToken(token),
      role: input.role,
      revoked: false,
      created_at: now(),
      last_used_at: null,
      expires_at: new Date(Date.now() + (input.expired ? -1000 : 15 * 60 * 1000)).toISOString(),
    };
    grants.push(row);
    send(res, 200, { id: row.id, token });
    return;
  }
  if (url.pathname === "/__fixture/revoke" && req.method === "POST") {
    const input = await readJson(req);
    const row = grants.find((grant) => grant.id === input.id);
    if (row) row.revoked = true;
    send(res, 200, { ok: true });
    return;
  }
  if (url.pathname === "/__fixture/expire" && req.method === "POST") {
    const input = await readJson(req);
    const row = grants.find((grant) => grant.id === input.id);
    if (row) row.expires_at = new Date(0).toISOString();
    send(res, 200, { ok: true });
    return;
  }
  if (url.pathname === "/__fixture/code") {
    send(res, 200, { code: adminCode });
    return;
  }
  if (url.pathname === "/__fixture/mutations") {
    send(res, 200, mutations);
    return;
  }

  if (url.pathname.startsWith("/auth/v1/admin/users")) {
    if (req.method === "GET") {
      send(res, 200, { users: [], aud: "authenticated" });
      return;
    }
    send(res, 200, {});
    return;
  }
  if (url.pathname.startsWith("/auth/v1/")) {
    send(res, 401, { message: "No fixture user session" });
    return;
  }

  if (!url.pathname.startsWith("/rest/v1/")) {
    send(res, 404, { message: "not found" });
    return;
  }
  if (![serviceKey, publicKey].includes(String(req.headers.apikey ?? ""))) {
    send(res, 401, { message: "invalid fixture key" });
    return;
  }

  const target = decodeURIComponent(url.pathname.slice("/rest/v1/".length));
  if (target.startsWith("rpc/")) {
    const rpc = target.slice(4);
    if (rpc === "admin_analytics") {
      send(res, 200, {
        from: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
        to: now(),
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
      return;
    }
    if (rpc === "admin_content_snapshot") {
      send(res, 200, {
        feature_flags: tables.feature_flags,
        ui_texts: tables.ui_texts,
        site_content: tables.site_content,
        substance_overrides: tables.substance_overrides,
        posts: tables.posts,
      });
      return;
    }
    send(res, 200, null);
    return;
  }

  if (target === "admin_device_tokens") {
    let rows = grants.filter((row) => matches(row, url.searchParams));
    if (req.method === "PATCH") {
      const input = await readJson(req);
      rows.forEach((row) => Object.assign(row, input));
      mutations.push({ table: target, method: "PATCH" });
    } else if (req.method === "DELETE") {
      for (const row of rows) {
        const index = grants.indexOf(row);
        if (index >= 0) grants.splice(index, 1);
      }
      mutations.push({ table: target, method: "DELETE" });
      rows = [];
    } else if (req.method === "POST") {
      const input = await readJson(req);
      const inserted = {
        id: randomUUID(),
        created_at: now(),
        last_used_at: null,
        revoked: false,
        ...input,
      };
      grants.push(inserted);
      rows = [inserted];
      mutations.push({ table: target, method: "POST" });
    }
    send(res, 200, bodyForObjectRequest(req, rows), {
      "content-range": `0-${Math.max(0, rows.length - 1)}/${rows.length}`,
    });
    return;
  }

  const table = target;
  if (!Object.hasOwn(tables, table)) tables[table] = [];
  let rows = tables[table].filter((row) => matches(row, url.searchParams));

  if (req.method === "HEAD") {
    res.writeHead(200, { "content-range": `*/${rows.length}` });
    res.end();
    return;
  }

  if (req.method === "POST") {
    const input = await readJson(req);
    const incoming = Array.isArray(input) ? input : [input];
    for (const value of incoming) {
      const identity = value.id
        ? ["id", value.id]
        : value.key
          ? ["key", value.key]
          : value.slug
            ? ["slug", value.slug]
            : null;
      const existing = identity
        ? tables[table].find((row) => String(row[identity[0]]) === String(identity[1]))
        : null;
      if (existing) Object.assign(existing, value, { updated_at: now() });
      else tables[table].push({ ...value, id: value.id ?? randomUUID(), updated_at: now() });
    }
    mutations.push({ table, method: "POST" });
    rows = tables[table].filter((row) => matches(row, url.searchParams));
  } else if (req.method === "PATCH") {
    const input = await readJson(req);
    rows.forEach((row) => Object.assign(row, input, { updated_at: now() }));
    mutations.push({ table, method: "PATCH" });
  } else if (req.method === "DELETE") {
    tables[table] = tables[table].filter((row) => !rows.includes(row));
    mutations.push({ table, method: "DELETE" });
    rows = [];
  }

  send(res, 200, bodyForObjectRequest(req, rows), {
    "content-range": `0-${Math.max(0, rows.length - 1)}/${rows.length}`,
  });
});

await new Promise((resolve) => api.listen(54329, "127.0.0.1", resolve));

const env = {
  ...process.env,
  ADMIN_ACCESS_KEY: adminCode,
  ADMIN_SESSION_SECRET: secret(),
  SUPABASE_URL: "http://127.0.0.1:54329",
  SUPABASE_SERVICE_ROLE_KEY: serviceKey,
  VITE_SUPABASE_URL: "http://127.0.0.1:54329",
  VITE_SUPABASE_PUBLISHABLE_KEY: publicKey,
  NODE_ENV: "test",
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
function stop() {
  if (stopping) return;
  stopping = true;
  grants.forEach((grant) => {
    grant.revoked = true;
  });
  app.kill("SIGTERM");
  api.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 2000).unref();
}
process.on("SIGTERM", stop);
process.on("SIGINT", stop);
app.on("exit", () => {
  if (!stopping) {
    api.close(() => process.exit(1));
  }
});
