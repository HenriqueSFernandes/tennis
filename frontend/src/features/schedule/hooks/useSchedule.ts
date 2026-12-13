import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../../../AuthContext";
import { getSchedule } from "../api";

// Week schedule. Cached 5 min (the API also caches the scrape for 90s),
// kept in cache 30 min so returning to a week is instant.

export function useSchedule(weekOffset: number) {
  const { isAuthenticated } = useAuth();

  return useQuery({
    queryKey: ["schedule", weekOffset],
    queryFn: () => getSchedule(weekOffset),
    enabled: isAuthenticated,
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
  });
}
