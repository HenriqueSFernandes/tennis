import type { IncomingMessage } from "node:http";
import { requireMcpAuth } from "@better-auth/mcp";
import { MCP_RESOURCE_URL } from "../../config/index.js";
import { auth } from "../../utils/auth.js";

// ── MCP auth context ────────────────────────────────────────────────────────
// Bearer JWTs are verified by the @better-auth/mcp plugin (signature
// against the in-process JWKS signing keys, issuer, audience bound to
// MCP_RESOURCE_URL, expiry). On failure the plugin's JSON-RPC 401/403
// Response (with the RFC 9728 WWW-Authenticate header) is returned
// verbatim; on success its claims become our tool auth context.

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

interface TokenClaims {
  sub?: string;
  scope?: string;
  scp?: string | string[];
  azp?: string;
  client_id?: string;
}

function scopesFromClaims(claims: TokenClaims): string[] {
  if (typeof claims.scope === "string") {
    return claims.scope.split(/\s+/).filter(Boolean);
  }
  if (Array.isArray(claims.scp)) return claims.scp;
  if (typeof claims.scp === "string") {
    return claims.scp.split(/[\s,]+/).filter(Boolean);
  }
  return [];
}

export async function authenticateMcpRequest(
  req: IncomingMessage,
  rawBody: Buffer,
): Promise<McpAuthContext | Response> {
  let claims: TokenClaims | undefined;
  const guarded = requireMcpAuth(
    auth,
    async (_request, payload) => {
      // SAFETY: payload is the verified JWT claims object from
      // requireMcpAuth (signature/issuer/audience/expiry already
      // checked by the plugin); TokenClaims only picks the fields we
      // read, each accessed defensively below.
      claims = payload as unknown as TokenClaims;
      return new Response(null, { status: 204 });
    },
    {
      resource: MCP_RESOURCE_URL,
      challengeScopes: [...MCP_SCOPES],
    },
  );

  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (Array.isArray(value)) {
      for (const v of value) headers.append(name, v);
    } else if (value) {
      headers.set(name, value);
    }
  }

  const url = new URL(req.url ?? "/mcp", MCP_RESOURCE_URL);
  const webReq = new Request(url, {
    method: req.method ?? "POST",
    headers,
    body: rawBody.length > 0 ? new Uint8Array(rawBody) : undefined,
  });
  const res = await guarded(webReq);
  if (!claims?.sub) return res;

  return {
    userId: claims.sub,
    clientId: claims.azp ?? claims.client_id ?? "unknown",
    scopes: scopesFromClaims(claims),
  };
}

export function hasScope(ctx: McpAuthContext, scope: string): boolean {
  return ctx.scopes.includes(scope);
}
