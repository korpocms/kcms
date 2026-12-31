import type { RequestFailure } from "../../../../core/result/public-api/request-result";

/**
 * A colour of an organization: its name, the stem of the adjective it
 * forms, whether that adjective takes no ending, and the colour it is
 * drawn in, null while none is set.
 */
export type OrganizationColour = {
  readonly id: string;
  readonly name: string;
  readonly adjective: string;
  readonly invariable: boolean;
  readonly drawing: string | null;
};

/** An organization's stripes from top to bottom, Grund, and Perkussion. */
export type OrganizationColours = {
  readonly stripes: readonly OrganizationColour[];
  readonly ground: OrganizationColour | null;
  readonly percussionTop: OrganizationColour | null;
  readonly percussionBottom: OrganizationColour | null;
};

/**
 * An organization of the register by its name with type and city, and
 * its colours, null without any.
 */
export type AffiliationOrganization = {
  readonly id: string;
  readonly name: string;
  readonly colours: OrganizationColours | null;
};

/** A member's membership in another association. */
export type Affiliation = {
  readonly id: string;
  readonly organization: AffiliationOrganization;
};

/**
 * The section of a member's profile: the affiliations by the name of the
 * organization, and whether the caller may change them.
 */
export type AffiliationsProfile = {
  readonly affiliations: readonly Affiliation[];
  readonly canEdit: boolean;
};

/**
 * The section, or that the caller may not see it.
 */
export type AffiliationsProfileOutcome =
  | { readonly kind: "visible"; readonly profile: AffiliationsProfile }
  | { readonly kind: "hidden" };

/**
 * How saving an affiliation ended: saved, refused because the member or
 * the organization does not exist or the member already belongs to it, or
 * a failed request.
 */
export type AffiliationSaveOutcome =
  | { readonly kind: "saved"; readonly profile: AffiliationsProfile }
  | { readonly kind: "unknown-member" }
  | { readonly kind: "unknown-organization" }
  | { readonly kind: "already-affiliated" }
  | RequestFailure;
