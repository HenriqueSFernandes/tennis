import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../AuthContext";
import { authClient } from "../lib/auth";

export interface Session {
  id: string;
  token: string;
  createdAt: Date;
  expiresAt: Date;
  ipAddress?: string | null;
  userAgent?: string | null;
  isCurrent?: boolean;
}

async function fetchSessions(): Promise<Session[]> {
  const { data } = await authClient.getSession();
  const currentToken = data?.session?.token;

  const sessionList = await authClient.listSessions();
  const mapped: Session[] = (sessionList.data ?? []).map((s) => ({
    id: s.id,
    token: s.token,
    createdAt: s.createdAt,
    expiresAt: s.expiresAt,
    ipAddress: s.ipAddress,
    userAgent: s.userAgent,
    isCurrent: s.token === currentToken,
  }));

  return mapped.sort((a, b) => {
    if (a.isCurrent) return -1;
    if (b.isCurrent) return 1;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

export function useSessions() {
  const { isAuthenticated, user } = useAuth();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["sessions"],
    queryFn: fetchSessions,
    enabled: isAuthenticated && !!user,
    staleTime: 30_000,
    gcTime: 30 * 60_000,
  });

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["sessions"] });

  const revokeMutation = useMutation({
    mutationFn: (token: string) => authClient.revokeSession({ token }),
    onSuccess: invalidate,
  });

  const revokeOthersMutation = useMutation({
    mutationFn: () => authClient.revokeOtherSessions(),
    onSuccess: invalidate,
  });

  return {
    sessions: query.data ?? [],
    isPending: query.isPending,
    revokeSession: revokeMutation.mutateAsync,
    revokingToken: revokeMutation.isPending
      ? (revokeMutation.variables ?? null)
      : null,
    revokeOtherSessions: revokeOthersMutation.mutateAsync,
    isRevokingOthers: revokeOthersMutation.isPending,
  };
}
