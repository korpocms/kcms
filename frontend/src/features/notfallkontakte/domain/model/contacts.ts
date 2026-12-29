import type { RequestFailure } from "../../../../core/result/public-api/request-result";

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
 * Why the server refused the contacts.
 */
export type ContactsRefusal =
  | "nameMissing"
  | "tooLong"
  | "emailMalformed"
  | "unknownContact"
  | "unknownMember"
  | "tooManyContacts";

/**
 * How saving the contacts ended: saved, refused, or a failed request.
 */
export type ContactsSaveOutcome =
  | { readonly kind: "saved"; readonly profile: ContactsProfile }
  | { readonly kind: ContactsRefusal }
  | RequestFailure;
