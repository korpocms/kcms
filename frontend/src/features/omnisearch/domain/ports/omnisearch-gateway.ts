import type { RequestResult } from "../../../../core/result/public-api/request-result";
import type { OmnisearchAnswer, OmnisearchRequest } from "../model/omnisearch";

/**
 * The Omnisearch operation of the API, which the data access layer
 * implements.
 */
export type OmnisearchGateway = {
  query(
    request: OmnisearchRequest,
    signal: AbortSignal,
  ): Promise<RequestResult<OmnisearchAnswer>>;
};
