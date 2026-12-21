import type { QueryClient } from "@tanstack/react-query";
import type { AccessFacade } from "../../domain/public-api/access-facade";
import type { AccessSession } from "../../domain/public-api/access-session";
import { sessionQuery } from "../view-models/session-query";

/**
 * The current session from the query cache, loaded once. app/composition
 * uses it to decide whether a route needs the login first.
 */
export function currentSession(
  queryClient: QueryClient,
  facade: AccessFacade,
): Promise<AccessSession> {
  return queryClient.ensureQueryData(sessionQuery(facade));
}
