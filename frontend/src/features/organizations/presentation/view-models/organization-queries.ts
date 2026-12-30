import { defineRead } from "../../../../core/query/public-api/read";
import type { OrganizationsFacade } from "../../domain/public-api/organizations-facade";

/**
 * Every read of organizations starts with this key, so a change can
 * invalidate them all at once.
 */
export const ORGANIZATIONS_KEY = ["organizations"] as const;

export const organizationsRead = (facade: OrganizationsFacade) =>
  defineRead({
    key: [...ORGANIZATIONS_KEY, "list"],
    run: (signal) => facade.list(signal),
  });

export const organizationRead = (facade: OrganizationsFacade, slug: string) =>
  defineRead({
    key: [...ORGANIZATIONS_KEY, "page", slug],
    run: (signal) => facade.organization(slug, signal),
  });

/**
 * The palette with how many organizations use each colour. Its key starts
 * like the organizations', so saving an organization refreshes the usage
 * and changing the palette refreshes the organizations' colours.
 */
export const paletteRead = (facade: Pick<OrganizationsFacade, "colours">) =>
  defineRead({
    key: [...ORGANIZATIONS_KEY, "palette"],
    run: (signal) => facade.colours(signal),
  });
