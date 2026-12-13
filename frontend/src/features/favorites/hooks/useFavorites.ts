import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../AuthContext";
import type {
  AddFavoriteRequest,
  BulkBookRequest,
  UpdateFavoriteRequest,
} from "../../../types";
import {
  addFavorite as apiAddFavorite,
  bulkBook as apiBulkBook,
  deleteFavorite as apiDeleteFavorite,
  updateFavorite as apiUpdateFavorite,
  getFavorites,
} from "../api";

export function useFavorites() {
  const { isAuthenticated } = useAuth();

  return useQuery({
    queryKey: ["favorites"],
    queryFn: () => getFavorites(),
    enabled: isAuthenticated,
    staleTime: 60_000,
    gcTime: 30 * 60_000,
  });
}

export function useFavoriteMutations() {
  const queryClient = useQueryClient();
  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["favorites"] });

  const addMutation = useMutation({
    mutationFn: (data: AddFavoriteRequest) => apiAddFavorite(data),
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiDeleteFavorite(id),
    onSuccess: invalidate,
  });

  const updateMutation = useMutation({
    mutationFn: (args: { id: string; data: UpdateFavoriteRequest }) =>
      apiUpdateFavorite(args.id, args.data),
    onSuccess: invalidate,
  });

  return {
    addFavorite: addMutation.mutateAsync,
    deleteFavorite: deleteMutation.mutateAsync,
    updateFavorite: async (id: string, data: UpdateFavoriteRequest) =>
      updateMutation.mutateAsync({ id, data }),
  };
}

// Bulk booking also changes schedule occupancy — bust both caches.
export function useBulkBook() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: BulkBookRequest) => apiBulkBook(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["schedule"] });
      queryClient.invalidateQueries({ queryKey: ["favorites"] });
    },
  });
}
