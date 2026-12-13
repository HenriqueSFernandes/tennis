import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../AuthContext";
import type {
  AddAccountRequest,
  UpdateAccountRequest,
} from "../../../types";
import {
  addAccount as apiAddAccount,
  deleteAccount as apiDeleteAccount,
  getAccounts,
  updateAccount as apiUpdateAccount,
} from "../api";

// Linked riotinto.pt accounts. Schedule embeds account names, so any
// change here also busts the schedule cache.

export function useAccounts() {
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["accounts"],
    queryFn: getAccounts,
    enabled: isAuthenticated,
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["accounts"] });
    queryClient.invalidateQueries({ queryKey: ["schedule"] });
  };

  const addMutation = useMutation({
    mutationFn: (data: AddAccountRequest) => apiAddAccount(data),
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiDeleteAccount(id),
    onSuccess: invalidate,
  });

  const updateMutation = useMutation({
    mutationFn: (args: { id: string; data: UpdateAccountRequest }) =>
      apiUpdateAccount(args.id, args.data),
    onSuccess: invalidate,
  });

  return {
    accounts: query.data ?? [],
    isPending: query.isPending,
    isFetching: query.isFetching,
    error: query.error?.message ?? "",
    addAccount: addMutation.mutateAsync,
    deleteAccount: deleteMutation.mutateAsync,
    updateAccount: async (id: string, data: UpdateAccountRequest) =>
      updateMutation.mutateAsync({ id, data }),
  };
}
