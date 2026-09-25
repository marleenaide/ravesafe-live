// MCP-Endpunkt (Streamable HTTP, zustandslos). Implementierung: src/lib/mcp/http.server.ts
import { createFileRoute } from "@tanstack/react-router";

import { createMcpHandler } from "../lib/mcp/http.server";
import mcp from "../lib/mcp/index";

export const Route = createFileRoute("/mcp")({
  server: {
    handlers: {
      ANY: createMcpHandler(mcp),
    },
  },
});
