import { getRouteApi } from "@tanstack/react-router";
import type {
  AffiliationMark,
  MarkedOrganization,
} from "../../features/affiliations/presentation/entry/affiliation-marks";
import { useBandOf } from "../../features/organizations/presentation/entry/use-band-of";
import { useOrganizationSlugs } from "../../features/organizations/presentation/entry/use-organization-slugs";
import { organizationHref } from "./organizations-route";

const shell = getRouteApi("/shell");

/**
 * The marks of the organizations a member belongs to, by their ID. The
 * band is drawn from the colours that come with a membership, so everyone
 * who sees the membership sees it; the address of the page comes from the
 * register, for users who may see that.
 */
export function useAffiliationMarks(
  organizations: readonly MarkedOrganization[],
): ReadonlyMap<string, AffiliationMark> {
  const { user } = shell.useRouteContext();
  const bandOf = useBandOf();
  const slugs = useOrganizationSlugs(
    user.seesOrganizations && organizations.length > 0,
  );
  return new Map(
    organizations.map(({ id, colours }): [string, AffiliationMark] => {
      const slug = slugs.get(id);
      const href = slug === undefined ? undefined : organizationHref(slug);
      const band = bandOf(colours);
      return [
        id,
        band === null
          ? { kind: "colourless", href }
          : { kind: "band", href, ...band },
      ];
    }),
  );
}
