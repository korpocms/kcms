import { defineRead } from "../../../../core/query/public-api/read";
import type { AccessFacade } from "../../domain/public-api/access-facade";

/**
 * The current session. A login or logout replaces or removes its data, so
 * it is never stale on its own; a later request answering 401 means the
 * session ended on the server.
 */
export const sessionRead = (facade: AccessFacade) =>
  defineRead({
    key: ["access", "session"],
    run: (signal) => facade.session(signal),
    staleTime: Number.POSITIVE_INFINITY,
  });
