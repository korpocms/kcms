import type { RequestResult } from "../../../../core/result/public-api/request-result";
import type {
  AffiliationOrganization,
  AffiliationSaveOutcome,
  AffiliationsProfileOutcome,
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
    organizationId: string,
  ): Promise<AffiliationSaveOutcome>;
  choices(
    signal: AbortSignal,
  ): Promise<RequestResult<readonly AffiliationOrganization[]>>;
};
