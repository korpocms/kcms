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

/**
 * What happened in a membership in one semester of the calendar, given as
 * its year and S for summer or W for winter, such as 2014W. note is null
 * without one.
 */
export type AffiliationStep = {
  readonly semester: string;
  readonly title: string;
  readonly note: string | null;
};

/**
 * A member's membership in another association, its steps by semester.
 * endedIn is the semester it ended in, as in AffiliationStep, or null
 * while it lasts.
 */
export type Affiliation = {
  readonly id: string;
  readonly organization: AffiliationOrganization;
  readonly endedIn: string | null;
  readonly steps: readonly AffiliationStep[];
};

/**
 * A member who belongs to an organization, their steps by semester;
 * endedIn is the semester the membership ended in, null while it lasts.
 */
export type OrganizationMember = {
  readonly memberId: string;
  readonly name: string;
  readonly steps: readonly AffiliationStep[];
  readonly endedIn: string | null;
};

/** A membership to save, its steps in any order. */
export type AffiliationInput = {
  readonly organizationId: string;
  readonly endedIn: string | null;
  readonly steps: readonly AffiliationStep[];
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
 * How saving an affiliation ended: saved, refused because the member, the
 * organization, or the affiliation to change does not exist, the member
 * already belongs to the organization, or a step lies after the end, or a
 * failed request.
 */
export type AffiliationSaveOutcome =
  | { readonly kind: "saved"; readonly profile: AffiliationsProfile }
  | { readonly kind: "unknown-member" }
  | { readonly kind: "unknown-organization" }
  | { readonly kind: "already-affiliated" }
  | { readonly kind: "unknown-affiliation" }
  | { readonly kind: "step-after-end" }
  | RequestFailure;

/**
 * How deleting an affiliation ended: deleted, refused because the member
 * does not exist or has no such affiliation, or a failed request.
 */
export type AffiliationRemoveOutcome =
  | { readonly kind: "removed"; readonly profile: AffiliationsProfile }
  | { readonly kind: "unknown-member" }
  | { readonly kind: "unknown-affiliation" }
  | RequestFailure;
