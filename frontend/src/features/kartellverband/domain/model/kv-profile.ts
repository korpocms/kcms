/**
 * The KV section of a member's profile: the number, the link to the
 * member's page in the KV's internal area, both null without a number,
 * and whether the caller may change the number.
 */
export type KvProfile = {
  readonly kvNumber: string | null;
  readonly link: string | null;
  readonly canEdit: boolean;
};

/**
 * The section, or that the caller may not see it.
 */
export type KvProfileOutcome =
  | { readonly kind: "visible"; readonly profile: KvProfile }
  | { readonly kind: "hidden" };

/**
 * How saving a number ended: saved, or refused because it is malformed or
 * another member has it.
 */
export type KvSaveOutcome =
  | { readonly kind: "saved"; readonly profile: KvProfile }
  | { readonly kind: "malformed" }
  | { readonly kind: "taken" };
