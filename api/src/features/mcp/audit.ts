import { randomUUID } from "node:crypto";
import { prisma } from "../../utils/prisma.js";
import type { McpAuthContext } from "./auth.js";

// ── MCP audit log ───────────────────────────────────────────────────────────
// One row per write-tool call (including scope-denied attempts) so a
// misbehaving or confused assistant's actions can be reconstructed
// after the fact. Arguments never contain credentials — MCP args are
// slots/accounts the user already knows. Read tools are not audited.

export async function recordToolCall(
  ctx: McpAuthContext,
  tool: string,
  args: Record<string, unknown>,
  success: boolean,
  error?: string,
): Promise<void> {
  try {
    await prisma.mcpToolCall.create({
      data: {
        id: randomUUID(),
        userId: ctx.userId,
        clientId: ctx.clientId,
        tool,
        argsJson: JSON.stringify(args),
        success,
        error: error ?? null,
      },
    });
  } catch (e) {
    console.error("Failed to record MCP tool call", e);
  }
}
