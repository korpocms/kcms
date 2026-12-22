/**
 * The KV section of a member's profile: the number, null without one,
 * and whether the caller may change the number.
 */
export type KvProfile = {
  readonly kvNumber: string | null;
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
