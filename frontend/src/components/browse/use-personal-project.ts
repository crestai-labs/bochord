import { useQuery } from "@tanstack/react-query";
import { api } from "@/api";
import { queryKeys } from "@/lib/queryKeys";

// usePersonalProject is the reader's My project. A bot has none: the query
// then fails, and the sections that need it do not show.
export function usePersonalProject(enabled = true) {
  return useQuery({
    queryKey: queryKeys.personalProject(),
    queryFn: api.personalProject,
    enabled,
    staleTime: Infinity,
    retry: false,
    meta: { suppressGlobalError: true },
  });
}
