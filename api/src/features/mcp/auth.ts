import type { IncomingMessage, ServerResponse } from "node:http";
import { BETTER_AUTH_URL } from "../../config/index.js";
import { prisma } from "../../utils/prisma.js";

// ── MCP auth context ────────────────────────────────────────────────────────
// Access tokens are opaque strings issued by the Better Auth MCP/OIDC
// provider plugin and stored in the oauth_access_token table. The plugin
// schema has no audience column, so tokens are not audience-bound; the
// only consumer of these tokens is this MCP endpoint, which makes the
// lookup below sufficient for v1.

export interface McpAuthContext {
  userId: string;
  clientId: string;
  scopes: string[];
}

export const MCP_SCOPES = [
  "openid",
  "profile",
  "email",
  "offline_access",
  "schedule:read",
  "bookings:read",
  "favorites:read",
  "bookings:write",
  "favorites:write",
] as const;

export async function authenticateMcpRequest(
  req: IncomingMessage,
): Promise<McpAuthContext | null> {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return null;
  const token = header.slice("Bearer ".length).trim();
  if (!token) return null;

  const row = await prisma.oauthAccessToken.findUnique({
    where: { accessToken: token },
  });
  if (!row?.userId) return null;
  if (row.accessTokenExpiresAt.getTime() <= Date.now()) return null;

  return {
    userId: row.userId,
    clientId: row.clientId,
    scopes: row.scopes.split(/[\s,]+/).filter(Boolean),
  };
}

export function hasScope(ctx: McpAuthContext, scope: string): boolean {
  return ctx.scopes.includes(scope);
}

function originOf(url: string): string {
  try {
    return new URL(url).origin;
  } catch {
    return url;
  }
}

export function sendMcpUnauthorized(res: ServerResponse): void {
  const origin = originOf(BETTER_AUTH_URL);
  res.writeHead(401, {
    "Content-Type": "application/json",
    "WWW-Authenticate":
      `Bearer resource_metadata="${origin}/.well-known/oauth-protected-resource", ` +
      `scope="${MCP_SCOPES.join(" ")}"`,
  });
  res.end(
    JSON.stringify({
      jsonrpc: "2.0",
      id: null,
      error: { code: -32001, message: "Unauthorized" },
    }),
  );
}
