import type { RequestResult } from "../../../../core/result/public-api/request-result";
import type {
  ChargierenDate,
  Choices,
  DateInput,
  DateList,
  DayRange,
  DeleteOutcome,
  ParticipationOutcome,
  SaveOutcome,
  Visits,
} from "../model/chargieren";

/**
 * The Chargieren operations of the API, which the data access layer
 * implements.
 */
export type ChargierenGateway = {
  /** The Chargiertermine of a range of days, at most 400. */
  list(range: DayRange, signal: AbortSignal): Promise<RequestResult<DateList>>;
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
  /** Adds the user's own member to those who take part. */
  signUp(id: string): Promise<ParticipationOutcome>;
  /** Removes the user's own member from those who take part. */
  signOff(id: string): Promise<ParticipationOutcome>;
  /** Adds the members to those who take part, all or none. */
  addParticipants(
    id: string,
    memberIds: readonly string[],
  ): Promise<ParticipationOutcome>;
  /** Removes the member from those who take part. */
  removeParticipant(
    id: string,
    memberId: string,
  ): Promise<ParticipationOutcome>;
};
