import type { RequestResult } from "../../../../core/result/public-api/request-result";
import type {
  AffiliationInput,
  AffiliationOrganization,
  AffiliationRemoveOutcome,
  AffiliationSaveOutcome,
  AffiliationsProfileOutcome,
  OrganizationMember,
} from "../model/affiliations";

/**
 * The Affiliations operations of the API, which the data access layer
 * implements.
 */
export type AffiliationsGateway = {
  profile(
    memberId: string,
    signal: AbortSignal,
  ): Promise<RequestResult<AffiliationsProfileOutcome>>;
  save(
    memberId: string,
    id: string | null,
    input: AffiliationInput,
  ): Promise<AffiliationSaveOutcome>;
  remove(memberId: string, id: string): Promise<AffiliationRemoveOutcome>;
  choices(
    signal: AbortSignal,
  ): Promise<RequestResult<readonly AffiliationOrganization[]>>;
  membersOf(
    organizationId: string,
    signal: AbortSignal,
  ): Promise<RequestResult<readonly OrganizationMember[]>>;
};
