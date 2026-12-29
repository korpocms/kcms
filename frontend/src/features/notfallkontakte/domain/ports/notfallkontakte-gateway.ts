import type { RequestResult } from "../../../../core/result/public-api/request-result";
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
  profile(
    memberId: string,
    signal: AbortSignal,
  ): Promise<RequestResult<ContactsProfileOutcome>>;
  saveContacts(
    memberId: string,
    contacts: readonly ContactInput[],
  ): Promise<ContactsSaveOutcome>;
};
