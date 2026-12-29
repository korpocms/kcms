import type { LegacyRpcClient } from "../../../../core/network/public-api/legacy-clients";
import { createNotfallkontakteAssembly } from "../internal/assembly/notfallkontakte-assembly";

/**
 * One emergency contact of a member. Only the name is required.
 */
export type ContactView = {
  readonly id: string;
  readonly name: string;
  readonly phone: string | null;
  readonly email: string | null;
  readonly comment: string | null;
};

/**
 * A contact to save, as entered: with the ID of a contact the member
 * keeps, or null for a new one. Empty values are none.
 */
export type ContactDraft = {
  readonly id: string | null;
  readonly name: string;
  readonly phone: string;
  readonly email: string;
  readonly comment: string;
};

/**
 * The emergency contacts section of a member's profile: the contacts in
 * their order, and whether the caller may change them.
 */
export type ContactsProfileView = {
  readonly contacts: readonly ContactView[];
  readonly canEdit: boolean;
};

/**
 * The section, or that the caller may not see it, such as another
 * member's contacts without notfallkontakte.all.view.
 */
export type ContactsProfileResult =
  | { readonly kind: "visible"; readonly profile: ContactsProfileView }
  | { readonly kind: "hidden" };

/**
 * How saving the contacts ended: saved, or refused because a contact has
 * no name, a value is too long, an e-mail address is not one, or a
 * contact was removed in the meantime, the member is unknown, or there
 * are more contacts than allowed.
 */
export type ContactsSaveResult =
  | { readonly kind: "saved"; readonly profile: ContactsProfileView }
  | { readonly kind: "nameMissing" }
  | { readonly kind: "tooLong" }
  | { readonly kind: "emailMalformed" }
  | { readonly kind: "unknownContact" }
  | { readonly kind: "unknownMember" }
  | { readonly kind: "tooManyContacts" };

/**
 * The Notfallkontakte feature for the rest of the frontend: the emergency
 * contacts section of the profile page (ADR 036). A plain object;
 * app/composition creates it and passes it to the section through
 * NotfallkontakteFacadeProvider.
 */
export type NotfallkontakteFacade = {
  profile(memberId: string): Promise<ContactsProfileResult>;
  /** Replaces the member's contacts with these, in this order. */
  saveContacts(
    memberId: string,
    contacts: readonly ContactDraft[],
  ): Promise<ContactsSaveResult>;
};

/**
 * Creates the facade on the API client of the installation.
 */
export function createNotfallkontakteFacade(
  rpc: LegacyRpcClient,
): NotfallkontakteFacade {
  const assembly = createNotfallkontakteAssembly(rpc);
  const optional = (value: string): string | null =>
    value.trim() === "" ? null : value.trim();
  return {
    profile: (memberId) => assembly.gateway().profile(memberId),
    saveContacts: (memberId, contacts) =>
      assembly.gateway().saveContacts(
        memberId,
        contacts.map((contact) => ({
          id: contact.id,
          name: contact.name.trim(),
          phone: optional(contact.phone),
          email: optional(contact.email),
          comment: optional(contact.comment),
        })),
      ),
  };
}
