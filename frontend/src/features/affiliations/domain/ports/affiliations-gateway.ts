import type { RequestResult } from "../../../../core/result/public-api/request-result";
import type {
  AffiliationInput,
  AffiliationOrganization,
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
    input: AffiliationInput,
  ): Promise<AffiliationSaveOutcome>;
  choices(
    signal: AbortSignal,
  ): Promise<RequestResult<readonly AffiliationOrganization[]>>;
  membersOf(
    organizationId: string,
    signal: AbortSignal,
  ): Promise<RequestResult<readonly OrganizationMember[]>>;
};
