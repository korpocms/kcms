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
  compose(): Promise<CircularComposition>;
  send(draft: CircularDraft): Promise<CircularSendOutcome>;
};
