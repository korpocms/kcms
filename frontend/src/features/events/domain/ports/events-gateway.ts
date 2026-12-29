import type { RequestResult } from "../../../../core/result/public-api/request-result";
import type {
  ChangeOutcome,
  EventInput,
  DayRange,
  EventList,
  EventPage,
  FeedLinks,
  Obligation,
  OccurrenceList,
  SaveOutcome,
} from "../model/events";

/**
 * The Events operations of the API, which the data access layer
 * implements.
 */
export type EventsGateway = {
  events(
    filter: DayRange & { readonly search: string | null },
    signal: AbortSignal,
  ): Promise<RequestResult<EventList>>;
  occurrences(
    range: DayRange,
    signal: AbortSignal,
  ): Promise<RequestResult<OccurrenceList>>;
  /** The page of an event, or null if it is missing or hidden. */
  page(
    slug: string,
    signal: AbortSignal,
  ): Promise<RequestResult<EventPage | null>>;
  saveEvent(event: EventInput): Promise<SaveOutcome>;
  deleteEvent(id: string): Promise<ChangeOutcome>;
  duplicateEvent(id: string): Promise<SaveOutcome>;
  obligations(
    signal: AbortSignal,
  ): Promise<RequestResult<readonly Obligation[]>>;
  saveObligation(obligation: {
    readonly id: string | null;
    readonly displayName: string;
    readonly abbreviation: string;
  }): Promise<SaveOutcome>;
  reorderObligations(ids: readonly string[]): Promise<ChangeOutcome>;
  deleteObligation(id: string): Promise<ChangeOutcome>;
  feeds(signal: AbortSignal): Promise<RequestResult<FeedLinks>>;
  renewFeed(): Promise<RequestResult<FeedLinks>>;
};
