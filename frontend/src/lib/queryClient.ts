import { QueryClient } from "@tanstack/react-query";

// One client for the app. Per-resource staleTime lives on each hook;
// retry once so 400s (e.g. "No accounts configured") surface quickly
// instead of after three backoff rounds.

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
    },
  },
});
