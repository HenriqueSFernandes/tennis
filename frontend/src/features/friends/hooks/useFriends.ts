import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../AuthContext";
import {
  acceptFriendRequest as apiAccept,
  getFriendBookings,
  getFriends,
  getFriendsBookings,
  getIncomingRequests,
  getMyProfile,
  getOutgoingRequests,
  rejectFriendRequest as apiReject,
  removeFriend as apiRemove,
  searchFriends as apiSearch,
  sendFriendRequest as apiSend,
  updatePrivacy as apiUpdatePrivacy,
  updateUsername as apiUpdateUsername,
} from "../api";

const FRIENDS_STALE = 60_000;
const GC = 30 * 60_000;

export function useFriends() {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: ["friends"],
    queryFn: getFriends,
    enabled: isAuthenticated,
    staleTime: FRIENDS_STALE,
    gcTime: GC,
  });
}

export function useIncomingRequests() {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: ["friend-requests", "incoming"],
    queryFn: getIncomingRequests,
    enabled: isAuthenticated,
    staleTime: FRIENDS_STALE,
    gcTime: GC,
  });
}

export function useOutgoingRequests() {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: ["friend-requests", "outgoing"],
    queryFn: getOutgoingRequests,
    enabled: isAuthenticated,
    staleTime: FRIENDS_STALE,
    gcTime: GC,
  });
}

export function useMyProfile() {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: ["me"],
    queryFn: getMyProfile,
    enabled: isAuthenticated,
    staleTime: FRIENDS_STALE,
    gcTime: GC,
  });
}

// One friend's bookings (DB-backed on the API, fast).
export function useFriendBookingsPage(friendId: string | undefined) {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: ["friend-bookings", friendId],
    queryFn: () => getFriendBookings(friendId ?? ""),
    enabled: isAuthenticated && !!friendId,
    staleTime: 30_000,
    gcTime: GC,
  });
}

// All friends' bookings for a week (the Campos overlay).
export function useFriendsWeekBookings(weekOffset: number, enabled: boolean) {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: ["friends-bookings", weekOffset],
    queryFn: () => getFriendsBookings(weekOffset),
    enabled: isAuthenticated && enabled,
    staleTime: FRIENDS_STALE,
    gcTime: GC,
  });
}

export function useFriendMutations() {
  const queryClient = useQueryClient();
  const invalidate = (keys: string[][]) => {
    for (const queryKey of keys) queryClient.invalidateQueries({ queryKey });
  };

  const sendMutation = useMutation({
    mutationFn: (username: string) => apiSend(username),
    onSuccess: () => invalidate([["friend-requests", "outgoing"]]),
  });

  const acceptMutation = useMutation({
    mutationFn: (requestId: string) => apiAccept(requestId),
    onSuccess: () =>
      invalidate([
        ["friends"],
        ["friend-requests", "incoming"],
        ["friend-requests", "outgoing"],
      ]),
  });

  const rejectMutation = useMutation({
    mutationFn: (requestId: string) => apiReject(requestId),
    onSuccess: () => invalidate([["friend-requests", "incoming"]]),
  });

  const removeMutation = useMutation({
    mutationFn: (friendId: string) => apiRemove(friendId),
    onSuccess: () => invalidate([["friends"]]),
  });

  const privacyMutation = useMutation({
    mutationFn: (value: boolean) => apiUpdatePrivacy(value),
    onSuccess: () => invalidate([["me"]]),
  });

  const usernameMutation = useMutation({
    mutationFn: (username: string) => apiUpdateUsername(username),
    onSuccess: () => invalidate([["me"]]),
  });

  return {
    sendRequest: sendMutation.mutateAsync,
    acceptRequest: acceptMutation.mutateAsync,
    rejectRequest: rejectMutation.mutateAsync,
    removeFriend: removeMutation.mutateAsync,
    updatePrivacy: privacyMutation.mutateAsync,
    updateUsername: usernameMutation.mutateAsync,
  };
}

export function useFriendSearch() {
  const searchMutation = useMutation({
    mutationFn: (query: string) => apiSearch(query),
  });

  return {
    search: searchMutation.mutateAsync,
    results: searchMutation.data ?? [],
    isSearching: searchMutation.isPending,
  };
}
