import { request } from "../../../core/api/client";

export interface McpConnection {
  clientId: string;
  name: string;
  icon: string | null;
  scopes: string[];
  grantedAt: string;
  lastUsedAt: string | null;
  accessTokenExpiresAt: string | null;
}

export function getMcpConnections(): Promise<{ connections: McpConnection[] }> {
  return request<{ connections: McpConnection[] }>("/mcp/connections");
}

export interface McpActivityEntry {
  id: string;
  tool: string;
  clientId: string;
  clientName: string;
  args: Record<string, unknown>;
  success: boolean;
  error: string | null;
  createdAt: string;
}

export function getMcpActivity(
  limit = 50,
): Promise<{ activity: McpActivityEntry[] }> {
  return request<{ activity: McpActivityEntry[] }>(
    `/mcp/activity?limit=${limit}`,
  );
}

export function revokeMcpConnection(clientId: string): Promise<{ ok: true }> {
  return request<{ ok: true }>(
    `/mcp/connections/${encodeURIComponent(clientId)}`,
    { method: "DELETE" },
  );
}
