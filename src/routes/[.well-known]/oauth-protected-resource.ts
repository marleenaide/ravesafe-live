// OAuth Protected Resource Metadata (RFC 9728) für den MCP-Endpunkt /mcp.
// Der Issuer wird aus VITE_SUPABASE_PROJECT_ID gebildet (siehe src/lib/mcp/index.ts).
import { createFileRoute } from "@tanstack/react-router";

import { createProtectedResourceMetadataHandler } from "../../lib/mcp/http.server";
import mcp from "../../lib/mcp/index";

export const Route = createFileRoute("/.well-known/oauth-protected-resource")({
  server: {
    handlers: {
      ANY: createProtectedResourceMetadataHandler(mcp),
    },
  },
});
