import type { RequestResult } from "../../../../core/result/public-api/request-result";
import type {
  CreationOutcome,
  DecisionOutcome,
  MemberChoices,
  NewMemberStatus,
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
  requests(
    archived: boolean,
    signal: AbortSignal,
  ): Promise<RequestResult<readonly RequestRecord[]>>;
  memberChoices(
    signal: AbortSignal,
  ): Promise<RequestResult<MemberChoices | "not-permitted">>;
  create(
    id: string,
    memberId: string | null,
    status?: NewMemberStatus,
  ): Promise<CreationOutcome>;
  archive(id: string): Promise<DecisionOutcome>;
  restore(id: string): Promise<DecisionOutcome>;
};
