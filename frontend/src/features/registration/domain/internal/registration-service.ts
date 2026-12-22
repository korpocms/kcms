import type {
  CreationOutcome,
  DecisionOutcome,
  MemberChoices,
  NewMemberStatus,
  RequestRecord,
  RequestDraft,
  SubmitOutcome,
} from "../model/requests";
import type { RegistrationGateway } from "../ports/registration-gateway";

/**
 * Registration requests. The server decides everything; the service only
 * drops the surrounding spaces of the typed values, as they are slips.
 */
export class RegistrationService {
  constructor(private readonly gateway: RegistrationGateway) {}

  submit(draft: RequestDraft): Promise<SubmitOutcome> {
    return this.gateway.submit({
      email: draft.email.trim(),
      firstName: draft.firstName.trim(),
      lastName: draft.lastName.trim(),
      birthday: draft.birthday,
      website: draft.website,
    });
  }

  requests(archived: boolean): Promise<readonly RequestRecord[]> {
    return this.gateway.requests(archived);
  }

  memberChoices(): Promise<MemberChoices | "not-permitted"> {
    return this.gateway.memberChoices();
  }

  create(
    id: string,
    memberId: string | null,
    status?: NewMemberStatus,
  ): Promise<CreationOutcome> {
    return this.gateway.create(id, memberId, status);
  }

  archive(id: string): Promise<DecisionOutcome> {
    return this.gateway.archive(id);
  }

  restore(id: string): Promise<DecisionOutcome> {
    return this.gateway.restore(id);
  }
}
