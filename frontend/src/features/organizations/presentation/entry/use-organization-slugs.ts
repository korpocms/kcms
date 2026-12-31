import { latestData } from "../../../../core/query/public-api/read";
import { useRead } from "../../../../core/query/public-api/use-read";
import { organizationsRead } from "../view-models/organization-queries";
import { useOrganizationsFacade } from "./organizations-facade-context";

/**
 * The slugs of the organizations' pages by the ID of the organization,
 * for a feature that shows several and has their other data itself.
 * Empty while loading, after a failure, or while not needed, which loads
 * nothing. It shares its read with the Korporationsverzeichnis.
 */
export function useOrganizationSlugs(
  isNeeded: boolean,
): ReadonlyMap<string, string> {
  const facade = useOrganizationsFacade();
  const organizations = latestData(
    useRead(isNeeded ? organizationsRead(facade) : null),
  );
  return new Map(organizations?.map(({ id, slug }) => [id, slug]));
}
