/**
 * One emergency contact of a member. Only the name is required.
 */
export type Contact = {
  readonly id: string;
  readonly name: string;
  readonly phone: string | null;
  readonly email: string | null;
  readonly comment: string | null;
};

/**
 * A contact to save: with the ID of a contact the member keeps, or null
 * for a new one.
 */
export type ContactInput = {
  readonly id: string | null;
  readonly name: string;
  readonly phone: string | null;
  readonly email: string | null;
  readonly comment: string | null;
};

/**
 * The emergency contacts section of a member's profile: the contacts in
 * their order, and whether the caller may change them.
 */
export type ContactsProfile = {
  readonly contacts: readonly Contact[];
  readonly canEdit: boolean;
};

/**
 * The section, or that the caller may not see it.
 */
export type ContactsProfileOutcome =
  | { readonly kind: "visible"; readonly profile: ContactsProfile }
  | { readonly kind: "hidden" };

/**
 * How saving the contacts ended: saved, or refused because a contact has
 * no name, a value is too long, an e-mail address is not one, or a
 * contact no longer exists.
 */
export type ContactsSaveOutcome =
  | { readonly kind: "saved"; readonly profile: ContactsProfile }
  | { readonly kind: "nameMissing" }
  | { readonly kind: "tooLong" }
  | { readonly kind: "emailMalformed" }
  | { readonly kind: "unknownContact" }
  | { readonly kind: "unknownMember" }
  | { readonly kind: "tooManyContacts" };
