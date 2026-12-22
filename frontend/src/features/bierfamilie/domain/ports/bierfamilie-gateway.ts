import type {
  BierfamilieProfileOutcome,
  LeibburschChoice,
  LeibburschSaveOutcome,
} from "../model/bierfamilie";

/**
 * The Bierfamilie operations of the API, which the data access layer
 * implements.
 */
export type BierfamilieGateway = {
  profile(memberId: string): Promise<BierfamilieProfileOutcome>;
  setLeibbursch(
    memberId: string,
    leibburschId: string | null,
    since: string | null,
  ): Promise<LeibburschSaveOutcome>;
  choices(): Promise<readonly LeibburschChoice[]>;
};
