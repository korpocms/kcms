import { defineRead } from "../../../../core/query/public-api/read";
import type { InstallationFacade } from "../../domain/public-api/installation-facade";

/**
 * The setup state. Every setup step answers with the new state, which
 * replaces its data, so it is never stale on its own; a step refused
 * because the setup moved on loads it again.
 */
export const setupStatusRead = (facade: InstallationFacade) =>
  defineRead({
    key: ["installation", "status"],
    run: (signal) => facade.status(signal),
    staleTime: Number.POSITIVE_INFINITY,
  });
