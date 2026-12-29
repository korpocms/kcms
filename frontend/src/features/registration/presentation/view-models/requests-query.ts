import { defineRead } from "../../../../core/query/public-api/read";
import type { RegistrationFacade } from "../../domain/public-api/registration-facade";

/**
 * The pending requests. The request administration and the count in the
 * navigation share them, so a decision updates both.
 */
export const requestsRead = (facade: RegistrationFacade) =>
  defineRead({
    key: ["registration", "requests"],
    run: (signal) => facade.requests(false, signal),
  });

/**
 * The archived requests, apart from the open ones so the count in the
 * navigation never sees them.
 */
export const archivedRequestsRead = (facade: RegistrationFacade) =>
  defineRead({
    key: ["registration", "archived-requests"],
    run: (signal) => facade.requests(true, signal),
  });
