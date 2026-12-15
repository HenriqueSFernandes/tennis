import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../AuthContext";
import { getMcpActivity, getMcpConnections, revokeMcpConnection } from "../api";

// OAuth clients the user has authorised via the MCP consent flow.

export function useMcpConnections() {
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["mcp-connections"],
    queryFn: getMcpConnections,
    enabled: isAuthenticated,
    staleTime: 60_000,
    gcTime: 30 * 60_000,
  });

  const revokeMutation = useMutation({
    mutationFn: (clientId: string) => revokeMcpConnection(clientId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["mcp-connections"] });
    },
  });

  return {
    connections: query.data?.connections ?? [],
    isPending: query.isPending,
    error: query.error?.message ?? "",
    revoke: revokeMutation.mutateAsync,
    revokingId: revokeMutation.isPending
      ? (revokeMutation.variables ?? null)
      : null,
  };
}

export function useMcpActivity(limit = 50) {
  const { isAuthenticated } = useAuth();

  const query = useQuery({
    queryKey: ["mcp-activity", limit],
    queryFn: () => getMcpActivity(limit),
    enabled: isAuthenticated,
    staleTime: 30_000,
    gcTime: 30 * 60_000,
  });

  return {
    activity: query.data?.activity ?? [],
    isPending: query.isPending,
    error: query.error?.message ?? "",
  };
}
