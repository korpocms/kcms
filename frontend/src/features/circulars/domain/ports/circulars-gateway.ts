import type { RequestResult } from "../../../../core/result/public-api/request-result";
import type {
  CircularComposition,
  CircularDraft,
  CircularSendOutcome,
} from "../model/circulars";

/**
 * The Circulars operations of the API, which the data access layer
 * implements.
 */
export type CircularsGateway = {
  compose(signal: AbortSignal): Promise<RequestResult<CircularComposition>>;
  send(draft: CircularDraft): Promise<CircularSendOutcome>;
};
