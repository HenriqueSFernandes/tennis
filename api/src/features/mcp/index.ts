import type { Context } from "hono";
import { BETTER_AUTH_URL, MCP_RESOURCE_URL } from "../../config/index.js";

export { handleMcpRequest } from "./server.js";

// ── OAuth discovery documents ───────────────────────────────────────────────
// MCP clients discover auth by fetching the protected-resource metadata
// at the API origin (RFC 9728), then the authorization server metadata.
// The Better Auth MCP plugin serves both under /api/auth/.well-known/…;
// these handlers expose them at the origin root where generic MCP
// clients look first.

// The 1.7 plugin's own PRM hook only matches requests at the origin
// root (its path check ignores the /api/auth mount prefix), so it can
// never fire here. Serve the same document shape ourselves: resource,
// authorization_servers, bearer methods, resource scopes, DPoP algs.
export function handleProtectedResourceMetadata(c: Context) {
  return c.json({
    resource: MCP_RESOURCE_URL,
    authorization_servers: [`${BETTER_AUTH_URL}/api/auth`],
    bearer_methods_supported: ["header"],
    scopes_supported: [
      "schedule:read",
      "bookings:read",
      "favorites:read",
      "bookings:write",
      "favorites:write",
    ],
    dpop_signing_alg_values_supported: [
      "EdDSA",
      "ES256",
      "ES512",
      "PS256",
      "RS256",
    ],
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
