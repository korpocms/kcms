import type { RequestResult } from "../../../../core/result/public-api/request-result";
import type {
  ChargierenDate,
  Choices,
  DateInput,
  DeleteOutcome,
  SaveOutcome,
  Visits,
} from "../model/chargieren";

/**
 * The Chargieren operations of the API, which the data access layer
 * implements.
 */
export type ChargierenGateway = {
  /**
   * The Chargiertermin with the slug, or null if there is none or the
   * user may not see it.
   */
  date(
    slug: string,
    signal: AbortSignal,
  ): Promise<RequestResult<ChargierenDate | null>>;
  /**
   * Creates a Chargiertermin when the ID is null, otherwise replaces
   * every field of the one with the ID.
   */
  save(id: string | null, date: DateInput): Promise<SaveOutcome>;
  /** Deletes a Chargiertermin with its participants. */
  delete(id: string): Promise<DeleteOutcome>;
  /** What to choose from, for those who manage Chargiertermine. */
  choices(signal: AbortSignal): Promise<RequestResult<Choices>>;
  /** Every Chargiertermin the organization hosts, newest first. */
  visits(hostId: string, signal: AbortSignal): Promise<RequestResult<Visits>>;
};
