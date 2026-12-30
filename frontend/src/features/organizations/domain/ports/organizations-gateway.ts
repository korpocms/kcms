import type { RequestResult } from "../../../../core/result/public-api/request-result";
import type { OrganizationSummary } from "../model/organizations";

/**
 * The Organizations operations of the API, which the data access layer
 * implements.
 */
export type OrganizationsGateway = {
  /** Every organization of the register with its colours, by name. */
  list(
    signal: AbortSignal,
  ): Promise<RequestResult<readonly OrganizationSummary[]>>;
};
