import { defineRead } from "../../../../core/query/public-api/read";
import type { AssociationFacade } from "../../domain/public-api/association-facade";

/**
 * The association's name. Saving the settings replaces its data, so it is
 * never stale on its own.
 */
export const associationNameRead = (facade: AssociationFacade) =>
  defineRead({
    key: ["association", "name"],
    run: (signal) => facade.name(signal),
    staleTime: Number.POSITIVE_INFINITY,
  });
