import type { Context } from "hono";
import { prisma } from "../../utils/prisma.js";
import { getUserIdFromContext } from "../auth/middleware.js";

// ── MCP OAuth connections (session-authenticated) ───────────────────────────
// Lists the OAuth clients the user has authorised through the MCP
// consent flow, and revokes them. Revocation deletes the user's tokens
// and consents for that client; the application row itself is kept
// because a client_id can in principle be shared across users.

export async function handleListMcpConnections(c: Context) {
  const userId = getUserIdFromContext(c);
  if (!userId) return c.json({ error: "Unauthorized" }, 401);

  const consents = await prisma.oauthConsent.findMany({
    where: { userId, consentGiven: true },
    orderBy: { createdAt: "desc" },
  });
  if (consents.length === 0) return c.json({ connections: [] });

  // Latest consent per client (re-authorising creates a new row).
  const consentByClient = new Map<string, (typeof consents)[number]>();
  for (const consent of consents) {
    if (!consentByClient.has(consent.clientId)) {
      consentByClient.set(consent.clientId, consent);
    }
  }
  const clientIds = [...consentByClient.keys()];

  const [apps, tokens] = await Promise.all([
    prisma.oauthApplication.findMany({
      where: { clientId: { in: clientIds } },
    }),
    prisma.oauthAccessToken.findMany({
      where: { userId, clientId: { in: clientIds } },
      orderBy: { updatedAt: "desc" },
    }),
  ]);

  const appByClient = new Map(apps.map((a) => [a.clientId, a]));
  const latestTokenByClient = new Map<string, (typeof tokens)[number]>();
  for (const token of tokens) {
    if (!latestTokenByClient.has(token.clientId)) {
      latestTokenByClient.set(token.clientId, token);
    }
  }

  const connections = clientIds.map((clientId) => {
    const consent = consentByClient.get(clientId)!;
    const app = appByClient.get(clientId);
    const token = latestTokenByClient.get(clientId);
    return {
      clientId,
      name: app?.name ?? clientId,
      icon: app?.icon ?? null,
      scopes: consent.scopes.split(/[\s,]+/).filter(Boolean),
      grantedAt: consent.createdAt.toISOString(),
      lastUsedAt: token?.updatedAt.toISOString() ?? null,
      accessTokenExpiresAt: token?.accessTokenExpiresAt.toISOString() ?? null,
    };
  });

  return c.json({ connections });
}

function parseArgsJson(json: string): Record<string, unknown> {
  try {
    const value = JSON.parse(json) as unknown;
    return typeof value === "object" && value !== null
      ? (value as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

export async function handleListMcpActivity(c: Context) {
  const userId = getUserIdFromContext(c);
  if (!userId) return c.json({ error: "Unauthorized" }, 401);

  const limitParam = parseInt(c.req.query("limit") ?? "50", 10);
  const limit = Number.isFinite(limitParam)
    ? Math.min(Math.max(limitParam, 1), 100)
    : 50;

  const rows = await prisma.mcpToolCall.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: limit,
  });

  const clientIds = [...new Set(rows.map((r) => r.clientId))];
  const apps =
    clientIds.length > 0
      ? await prisma.oauthApplication.findMany({
          where: { clientId: { in: clientIds } },
        })
      : [];
  const nameByClient = new Map(apps.map((a) => [a.clientId, a.name]));

  const activity = rows.map((r) => ({
    id: r.id,
    tool: r.tool,
    clientId: r.clientId,
    clientName: nameByClient.get(r.clientId) ?? r.clientId,
    args: parseArgsJson(r.argsJson),
    success: r.success,
    error: r.error,
    createdAt: r.createdAt.toISOString(),
  }));

  return c.json({ activity });
}

export async function handleRevokeMcpConnection(c: Context) {
  const userId = getUserIdFromContext(c);
  if (!userId) return c.json({ error: "Unauthorized" }, 401);

  const clientId = c.req.param("clientId");
  const consent = await prisma.oauthConsent.findFirst({
    where: { userId, clientId },
  });
  if (!consent) return c.json({ error: "Connection not found" }, 404);

  await prisma.$transaction([
    prisma.oauthAccessToken.deleteMany({ where: { userId, clientId } }),
    prisma.oauthConsent.deleteMany({ where: { userId, clientId } }),
  ]);

  return c.json({ ok: true });
}
