import type { RequestResult } from "../../../../core/result/public-api/request-result";
import type { UpdatesOverview } from "../model/updates";

/**
 * The Packages operations of the API, which the data access layer
 * implements.
 */
export type PackagesGateway = {
  updates(signal: AbortSignal): Promise<RequestResult<UpdatesOverview>>;
};
