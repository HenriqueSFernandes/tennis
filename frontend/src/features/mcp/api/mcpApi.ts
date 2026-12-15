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

export function revokeMcpConnection(clientId: string): Promise<{ ok: true }> {
  return request<{ ok: true }>(
    `/mcp/connections/${encodeURIComponent(clientId)}`,
    { method: "DELETE" },
  );
}
