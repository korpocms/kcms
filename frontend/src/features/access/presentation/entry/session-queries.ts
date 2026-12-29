import type { ReadCache } from "../../../../core/query/public-api/read-cache";
import type { AccessFacade } from "../../domain/public-api/access-facade";
import type { AccessSession } from "../../domain/public-api/access-session";
import { sessionRead } from "../view-models/session-query";

/**
 * The current session from the cache, loaded once. app/composition uses
 * it to decide whether a route needs the login first. Rejects with the
 * RequestFailure, so the route shows its error page.
 */
export function currentSession(
  cache: ReadCache,
  facade: AccessFacade,
): Promise<AccessSession> {
  return cache.load(sessionRead(facade));
}
