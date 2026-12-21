import type {
  DecisionOutcome,
  LinkableMember,
  RequestRecord,
  RequestDraft,
  SubmitOutcome,
} from "../model/requests";

/**
 * The registration operations of the API, which the data access layer
 * implements.
 */
export type RegistrationGateway = {
  submit(draft: RequestDraft): Promise<SubmitOutcome>;
  requests(archived: boolean): Promise<readonly RequestRecord[]>;
  memberChoices(): Promise<readonly LinkableMember[] | "not-permitted">;
  create(id: string, memberId: string | null): Promise<DecisionOutcome>;
  archive(id: string): Promise<DecisionOutcome>;
  restore(id: string): Promise<DecisionOutcome>;
};
