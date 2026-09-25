/**
 * Minimale, lokale MCP-Definitions-API (ersetzt @lovable.dev/mcp-js).
 *
 * Tools werden mit einem rohen zod-Shape als `inputSchema` beschrieben; die
 * eigentliche Protokoll-Abwicklung übernimmt das offizielle
 * `@modelcontextprotocol/sdk` in `./http.server.ts`.
 */
import type { z } from "zod";

export type ToolAnnotations = {
  title?: string;
  readOnlyHint?: boolean;
  destructiveHint?: boolean;
  idempotentHint?: boolean;
  openWorldHint?: boolean;
};

export type ToolTextContent = { type: "text"; text: string };

export type ToolResult = {
  content: ToolTextContent[];
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
};

export type ToolDefinition<TShape extends z.ZodRawShape = z.ZodRawShape> = {
  name: string;
  title?: string;
  description: string;
  inputSchema: TShape;
  annotations?: ToolAnnotations;
  handler: (args: z.infer<z.ZodObject<TShape>>) => ToolResult | Promise<ToolResult>;
};

export type McpOAuthConfig = {
  type: "oauth";
  /** OAuth-Issuer, z. B. `https://<ref>.supabase.co/auth/v1`. */
  issuer: string;
  /** Akzeptierte `aud`-Werte (Supabase: "authenticated"). */
  acceptedAudiences: readonly string[];
  /** JWKS-URL; Standard: `<issuer>/.well-known/jwks.json`. */
  jwksUri?: string;
  /** Tokens ohne `client_id`/`azp` (normale App-Sessions) ablehnen. Standard: true. */
  requireOAuthClientClaim?: boolean;
};

export type McpDefinition = {
  name: string;
  title: string;
  version: string;
  instructions?: string;
  auth?: McpOAuthConfig;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  tools: readonly ToolDefinition<any>[];
};

/** Fehler, dessen Nachricht direkt an den MCP-Aufrufer geht (isError-Ergebnis). */
export class ToolError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "ToolError";
  }
}

export function defineTool<TShape extends z.ZodRawShape>(
  def: ToolDefinition<TShape>,
): ToolDefinition<TShape> {
  return def;
}

export function defineMcp(def: McpDefinition): McpDefinition {
  const seen = new Set<string>();
  for (const tool of def.tools) {
    if (seen.has(tool.name)) throw new Error(`MCP: doppelter Tool-Name "${tool.name}"`);
    seen.add(tool.name);
  }
  return def;
}

export const auth = {
  oauth: {
    issuer(options: {
      issuer: string;
      acceptedAudiences: string | readonly string[];
      jwksUri?: string;
      requireOAuthClientClaim?: boolean;
    }): McpOAuthConfig {
      return {
        type: "oauth",
        issuer: options.issuer.replace(/\/+$/, ""),
        acceptedAudiences:
          typeof options.acceptedAudiences === "string"
            ? [options.acceptedAudiences]
            : [...options.acceptedAudiences],
        jwksUri: options.jwksUri,
        requireOAuthClientClaim: options.requireOAuthClientClaim,
      };
    },
  },
} as const;
