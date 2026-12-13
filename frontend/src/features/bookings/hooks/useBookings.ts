import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { BookRequest, CancelRequest } from "../../../types";
import {
  book as apiBook,
  cancelBook as apiCancelBook,
  exportBookings as apiExportBookings,
} from "../api";

// Book/cancel mutations. Success invalidates every cached week — the
// API busts its own scrape cache too, so the refetch is cheap.

export function useBookingMutations() {
  const queryClient = useQueryClient();
  const invalidateSchedule = () =>
    queryClient.invalidateQueries({ queryKey: ["schedule"] });

  const bookMutation = useMutation({
    mutationFn: (data: BookRequest) => apiBook(data),
    onSuccess: invalidateSchedule,
  });

  const cancelMutation = useMutation({
    mutationFn: (data: CancelRequest) => apiCancelBook(data),
    onSuccess: invalidateSchedule,
  });

  const exportMutation = useMutation({
    mutationFn: (accountId?: string) => apiExportBookings(accountId),
  });

  return {
    book: bookMutation.mutateAsync,
    cancelBook: cancelMutation.mutateAsync,
    exportBookings: exportMutation.mutateAsync,
    isExporting: exportMutation.isPending,
  };
}
