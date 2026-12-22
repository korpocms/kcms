import { queryOptions } from "@tanstack/react-query";
import type { AssociationFacade } from "../../domain/public-api/association-facade";

/**
 * The query key of the association's name in the query cache.
 */
export const associationNameKey = ["association", "name"] as const;

/**
 * The query of the association's name. Saving the settings replaces its
 * data, so it is never stale on its own.
 */
export function associationNameQuery(facade: AssociationFacade) {
  return queryOptions({
    queryKey: associationNameKey,
    queryFn: () => facade.name(),
    staleTime: Number.POSITIVE_INFINITY,
  });
}
