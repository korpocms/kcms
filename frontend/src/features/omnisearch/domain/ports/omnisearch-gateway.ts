import type { OmnisearchAnswer, OmnisearchRequest } from "../model/omnisearch";

/**
 * The Omnisearch operation of the API, which the data access layer
 * implements.
 */
export type OmnisearchGateway = {
  query(request: OmnisearchRequest): Promise<OmnisearchAnswer>;
};
