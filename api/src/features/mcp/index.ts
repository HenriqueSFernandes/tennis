import type { Context } from "hono";
import { BETTER_AUTH_URL, MCP_RESOURCE_URL } from "../../config/index.js";
import { MCP_SCOPES } from "./auth.js";

export { handleMcpRequest } from "./server.js";

// ── OAuth discovery documents ───────────────────────────────────────────────
// MCP clients discover auth by fetching the protected-resource metadata
// at the API origin (RFC 9728), then the authorization server metadata.
// The Better Auth MCP plugin serves both under /api/auth/.well-known/…;
// these handlers expose them at the origin root where generic MCP
// clients look first.

function originOf(url: string): string {
  try {
    return new URL(url).origin;
  } catch {
    return url;
  }
}

export function handleProtectedResourceMetadata(c: Context) {
  return c.json({
    resource: MCP_RESOURCE_URL,
    authorization_servers: [originOf(BETTER_AUTH_URL)],
    jwks_uri: `${BETTER_AUTH_URL}/api/auth/mcp/jwks`,
    scopes_supported: [...MCP_SCOPES],
    bearer_methods_supported: ["header"],
  });
}

export async function handleOAuthServerMetadata(_c: Context) {
  const upstream = await fetch(
    `${BETTER_AUTH_URL}/api/auth/.well-known/oauth-authorization-server`,
    { headers: { accept: "application/json" } },
  );
  return new Response(await upstream.text(), {
    status: upstream.status,
    headers: {
      "content-type": "application/json",
      "cache-control": "public, max-age=300",
    },
  });
}
