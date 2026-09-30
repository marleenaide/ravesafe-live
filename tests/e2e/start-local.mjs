import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";

const secret = () => randomBytes(32).toString("base64url");
const serviceKey = secret();
const publicKey = secret();

function send(res, status, value, headers = {}) {
  res.writeHead(status, { "content-type": "application/json", ...headers });
  res.end(value === undefined ? "" : JSON.stringify(value));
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
  ...process.env,
  NODE_ENV: "test",
  ADMIN_ACCESS_KEY: "e2e-admin-access-key",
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
