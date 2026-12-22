import type {
  ContactInput,
  ContactsProfileOutcome,
  ContactsSaveOutcome,
} from "../model/contacts";

/**
 * The Notfallkontakte operations of the API, which the data access layer
 * implements.
 */
export type NotfallkontakteGateway = {
  profile(memberId: string): Promise<ContactsProfileOutcome>;
  saveContacts(
    memberId: string,
    contacts: readonly ContactInput[],
  ): Promise<ContactsSaveOutcome>;
};
