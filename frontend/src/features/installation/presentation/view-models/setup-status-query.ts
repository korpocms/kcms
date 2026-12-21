import { queryOptions } from "@tanstack/react-query";
import type { InstallationFacade } from "../../domain/public-api/installation-facade";

/**
 * The query key of the setup state in the query cache.
 */
export const SETUP_STATUS_QUERY_KEY = ["installation", "status"] as const;

/**
 * The query of the setup state. Every setup step answers with the new
 * state, which replaces its data, so it is never stale on its own; a step
 * refused because the setup moved on loads it again.
 */
export function setupStatusQuery(facade: InstallationFacade) {
  return queryOptions({
    queryKey: SETUP_STATUS_QUERY_KEY,
    queryFn: () => facade.status(),
    staleTime: Number.POSITIVE_INFINITY,
  });
}
