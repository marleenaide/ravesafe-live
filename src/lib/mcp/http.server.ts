/**
 * MCP-HTTP-Handler (server-only) — lokale Implementierung auf Basis des
 * offiziellen `@modelcontextprotocol/sdk` (ersetzt @lovable.dev/mcp-js).
 *
 * - `/mcp`: Streamable HTTP, zustandslos (pro Request ein neuer Server), nur POST.
 * - `/.well-known/oauth-protected-resource`: RFC 9728 Metadaten.
 * - Auth: OAuth-Bearer-JWT des Supabase-Auth-Servers, verifiziert über JWKS.
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { createRemoteJWKSet, decodeProtectedHeader, jwtVerify, type JWTPayload } from "jose";
import { ToolError, type McpDefinition, type McpOAuthConfig, type ToolResult } from "./sdk";

const RESOURCE_PATH = "/mcp";
const METADATA_PATH = "/.well-known/oauth-protected-resource";
const ALGORITHMS = ["RS256", "RS384", "RS512", "ES256", "ES384", "ES512", "EdDSA"];
const ACCESS_TOKEN_TYPS = ["at+jwt", "JWT"];
const EXPOSE_HEADERS = "WWW-Authenticate, Mcp-Session-Id, Mcp-Protocol-Version";
const ALLOW_HEADERS =
  "Authorization, Content-Type, Mcp-Session-Id, Mcp-Protocol-Version, Last-Event-ID";

type AuthOk = { ok: true; claims?: JWTPayload };
type AuthFail = { ok: false; response: Response };

/* ------------------------------------------------------------------ helpers */

function publicOrigin(request: Request): string {
  const url = new URL(request.url);
  const fwdHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const fwdProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const host = fwdHost || url.host;
  const proto = fwdProto === "http" || fwdProto === "https" ? fwdProto : url.protocol.slice(0, -1);
  return `${proto}://${host}`;
}

function resourceUrl(request: Request) {
  return `${publicOrigin(request)}${RESOURCE_PATH}`;
}

function metadataUrl(request: Request) {
  return `${publicOrigin(request)}${METADATA_PATH}`;
}

function withCors(response: Response): Response {
  response.headers.set("Access-Control-Allow-Origin", "*");
  response.headers.set("Access-Control-Expose-Headers", EXPOSE_HEADERS);
  return response;
}

function preflight(allow: string): Response {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": allow,
      "Access-Control-Allow-Headers": ALLOW_HEADERS,
      "Access-Control-Max-Age": "86400",
    },
  });
}

function json(body: unknown, status: number, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function quote(v: string) {
  return `"${v
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')}"`;
}

function challenge(request: Request, status: 401 | 403, error?: string, description?: string) {
  const parts = [`realm=${quote("mcp")}`, `resource_metadata=${quote(metadataUrl(request))}`];
  if (error) parts.push(`error=${quote(error)}`);
  if (description) parts.push(`error_description=${quote(description)}`);
  return json({ error: status === 403 ? "forbidden" : "unauthorized" }, status, {
    "WWW-Authenticate": `Bearer ${parts.join(", ")}`,
    "Cache-Control": "no-store",
  });
}

/* --------------------------------------------------------------------- auth */

const jwksCache = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

function jwksFor(cfg: McpOAuthConfig) {
  const uri = cfg.jwksUri ?? `${cfg.issuer}/.well-known/jwks.json`;
  let set = jwksCache.get(uri);
  if (!set) {
    set = createRemoteJWKSet(new URL(uri), { timeoutDuration: 5_000 });
    jwksCache.set(uri, set);
  }
  return set;
}

function issuerIsConfigured(cfg: McpOAuthConfig) {
  return !/project-ref-unset/.test(cfg.issuer);
}

async function authorize(mcp: McpDefinition, request: Request): Promise<AuthOk | AuthFail> {
  const cfg = mcp.auth;
  if (!cfg) return { ok: true };
  if (!issuerIsConfigured(cfg)) {
    console.error("[mcp] VITE_SUPABASE_PROJECT_ID fehlt — OAuth-Issuer nicht konfiguriert.");
    return {
      ok: false,
      response: json({ error: "oauth configuration error" }, 500, { "Cache-Control": "no-store" }),
    };
  }

  const header = request.headers.get("Authorization")?.trim() ?? "";
  const match = /^Bearer\s+(\S+)$/i.exec(header);
  if (!match) return { ok: false, response: challenge(request, 401) };
  const token = match[1];

  try {
    const typ = decodeProtectedHeader(token).typ;
    if (typeof typ !== "string" || !ACCESS_TOKEN_TYPS.includes(typ)) {
      return {
        ok: false,
        response: challenge(
          request,
          401,
          "invalid_token",
          "Access token typ header is not accepted",
        ),
      };
    }
    const { payload } = await jwtVerify(token, jwksFor(cfg), {
      issuer: [cfg.issuer, `${cfg.issuer}/`],
      algorithms: ALGORITHMS,
      requiredClaims: ["sub", "exp"],
      clockTolerance: 30,
    });
    const aud =
      payload.aud === undefined ? [] : Array.isArray(payload.aud) ? payload.aud : [payload.aud];
    if (!aud.some((a) => cfg.acceptedAudiences.includes(a))) {
      return {
        ok: false,
        response: challenge(request, 401, "invalid_token", "token audience is not accepted"),
      };
    }
    if (typeof payload.sub !== "string" || !payload.sub.trim()) {
      return {
        ok: false,
        response: challenge(request, 401, "invalid_token", "token subject claim is missing"),
      };
    }
    const clientId =
      (typeof payload.client_id === "string" && payload.client_id) ||
      (typeof payload.azp === "string" && payload.azp) ||
      "";
    if (cfg.requireOAuthClientClaim !== false && !clientId) {
      return {
        ok: false,
        response: challenge(request, 401, "invalid_token", "OAuth client claim is required"),
      };
    }
    return { ok: true, claims: payload };
  } catch (err) {
    const code = (err as { code?: string })?.code ?? "";
    if (code === "ERR_JWKS_TIMEOUT" || (err instanceof TypeError && /fetch/i.test(err.message))) {
      console.error("[mcp] JWKS nicht erreichbar", err);
      return {
        ok: false,
        response: json({ error: "authorization server unreachable" }, 503, {
          "Cache-Control": "no-store",
          "Retry-After": "30",
        }),
      };
    }
    return {
      ok: false,
      response: challenge(request, 401, "invalid_token", "Invalid access token"),
    };
  }
}

/* ------------------------------------------------------------------ handlers */

function toolCallback(tool: McpDefinition["tools"][number]) {
  return async (args: unknown): Promise<ToolResult> => {
    try {
      const result = await tool.handler((args ?? {}) as never);
      if (!result) {
        return {
          content: [{ type: "text", text: `tool "${tool.name}" returned no result` }],
          isError: true,
        };
      }
      return result;
    } catch (err) {
      if (err instanceof ToolError) {
        return { content: [{ type: "text", text: err.message }], isError: true };
      }
      console.error(`[mcp] tool ${tool.name} failed`, err);
      return { content: [{ type: "text", text: "tool execution failed" }], isError: true };
    }
  };
}

export function createMcpHandler(mcp: McpDefinition) {
  const allow = "POST, OPTIONS";
  return async ({ request }: { request: Request }): Promise<Response> => {
    if (request.method === "OPTIONS") return preflight(allow);

    const respond = async (): Promise<Response> => {
      const authResult = await authorize(mcp, request);
      if (!authResult.ok) return authResult.response;
      if (request.method !== "POST") {
        return json(
          {
            jsonrpc: "2.0",
            id: null,
            error: {
              code: -32000,
              message:
                "Method not allowed: stateless server offers no standalone SSE stream (GET) or session (DELETE).",
            },
          },
          405,
          { Allow: allow },
        );
      }
      try {
        const server = new McpServer(
          { name: mcp.name, version: mcp.version, title: mcp.title },
          { instructions: mcp.instructions },
        );
        for (const tool of mcp.tools) {
          server.registerTool(
            tool.name,
            {
              title: tool.title,
              description: tool.description,
              inputSchema: tool.inputSchema,
              annotations: tool.annotations,
            },
            // Strukturell kompatibel mit CallToolResult des SDK.
            toolCallback(tool) as never,
          );
        }
        const transport = new WebStandardStreamableHTTPServerTransport({
          sessionIdGenerator: undefined,
        });
        await server.connect(transport);
        return await transport.handleRequest(request);
      } catch (err) {
        console.error("[mcp] transport error", err);
        return json(
          { jsonrpc: "2.0", id: null, error: { code: -32603, message: "internal error" } },
          500,
        );
      }
    };

    const response = withCors(await respond());
    if (!response.headers.has("Cache-Control")) response.headers.set("Cache-Control", "no-store");
    return response;
  };
}

export function createProtectedResourceMetadataHandler(mcp: McpDefinition) {
  const allow = "GET, HEAD, OPTIONS";
  return async ({ request }: { request: Request }): Promise<Response> => {
    if (request.method === "OPTIONS") return preflight(allow);
    let response: Response;
    if (!mcp.auth) {
      response = json({ error: "not found" }, 404, { "Cache-Control": "no-store" });
    } else if (request.method !== "GET" && request.method !== "HEAD") {
      response = json({ error: "method not allowed" }, 405, {
        Allow: allow,
        "Cache-Control": "no-store",
      });
    } else if (!issuerIsConfigured(mcp.auth)) {
      console.error("[mcp] VITE_SUPABASE_PROJECT_ID fehlt — OAuth-Issuer nicht konfiguriert.");
      response = json({ error: "oauth configuration error" }, 500, { "Cache-Control": "no-store" });
    } else {
      response = json(
        {
          resource: resourceUrl(request),
          authorization_servers: [mcp.auth.issuer],
          bearer_methods_supported: ["header"],
          resource_name: mcp.title,
        },
        200,
        { "Cache-Control": "public, max-age=300", Vary: "Host, X-Forwarded-Host" },
      );
      if (request.method === "HEAD") {
        response = new Response(null, { status: 200, headers: response.headers });
      }
    }
    return withCors(response);
  };
}
