import type { AffiliationOrganizationEntry } from "../../domain/public-api/affiliations-facade";
import type { AffiliationMark } from "../views/affiliations-section-view";

export type { AffiliationMark };

/** An organization a member belongs to, by its ID and with its colours. */
export type MarkedOrganization = AffiliationOrganizationEntry;

/**
 * A hook that gives the marks of organizations by their ID. The app
 * provides it, because the register belongs to another feature; the
 * section calls it on every render.
 */
export type UseAffiliationMarks = (
  organizations: readonly MarkedOrganization[],
) => ReadonlyMap<string, AffiliationMark>;
