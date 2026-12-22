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
  ): Promise<EventList>;
  occurrences(range: DayRange): Promise<OccurrenceList>;
  /** The page of an event, or null if it is missing or hidden. */
  page(slug: string): Promise<EventPage | null>;
  saveEvent(event: EventInput): Promise<SaveOutcome>;
  deleteEvent(id: string): Promise<ChangeOutcome>;
  duplicateEvent(id: string): Promise<SaveOutcome>;
  skipDate(skip: {
    readonly eventId: string;
    readonly date: string;
    readonly isSkipped: boolean;
  }): Promise<ChangeOutcome>;
  cancelDate(cancellation: {
    readonly eventId: string;
    readonly date: string;
    readonly isCancelled: boolean;
  }): Promise<ChangeOutcome>;
  obligations(): Promise<readonly Obligation[]>;
  saveObligation(obligation: {
    readonly id: string | null;
    readonly displayName: string;
    readonly abbreviation: string;
  }): Promise<SaveOutcome>;
  reorderObligations(ids: readonly string[]): Promise<ChangeOutcome>;
  deleteObligation(id: string): Promise<ChangeOutcome>;
  feeds(): Promise<FeedLinks>;
  renewFeed(): Promise<FeedLinks>;
};
