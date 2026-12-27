import type {
  BierfamilieProfileOutcome,
  BierfamilieTask,
  LeibburschChoice,
  LeibLink,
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
  /** The links that began from from to before to; none without bierfamilie.all.view. */
  links(from: string, to: string): Promise<readonly LeibLink[]>;
  /** The open tasks of the caller's own Bierfamilie. */
  tasks(): Promise<readonly BierfamilieTask[]>;
};
