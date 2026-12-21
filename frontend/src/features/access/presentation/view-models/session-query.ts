import { queryOptions } from "@tanstack/react-query";
import type { AccessFacade } from "../../domain/public-api/access-facade";

/**
 * The query key of the current session in the query cache.
 */
export const SESSION_QUERY_KEY = ["access", "session"] as const;

/**
 * The query of the current session. A login or logout replaces or removes
 * its data, so it is never stale on its own; a later request answering 401
 * means the session ended on the server.
 */
export function sessionQuery(facade: AccessFacade) {
  return queryOptions({
    queryKey: SESSION_QUERY_KEY,
    queryFn: () => facade.session(),
    staleTime: Number.POSITIVE_INFINITY,
  });
}
