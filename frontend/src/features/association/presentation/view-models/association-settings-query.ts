import { queryOptions } from "@tanstack/react-query";
import type { AssociationFacade } from "../../domain/public-api/association-facade";

/**
 * The query key of the general settings in the query cache.
 */
export const associationSettingsKey = ["association", "settings"] as const;

/**
 * The query of the general settings, which the form and the favicon
 * share, so they load once.
 */
export function associationSettingsQuery(facade: AssociationFacade) {
  return queryOptions({
    queryKey: associationSettingsKey,
    queryFn: () => facade.settings(),
  });
}
