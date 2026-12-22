import type {
  CalendarEvent,
  ChangeOutcome,
  EventInput,
  EventSemesters,
  FeedLinks,
  Obligation,
  SaveOutcome,
} from "../model/events";

/**
 * The Events operations of the API, which the data access layer
 * implements.
 */
export type EventsGateway = {
  events(filter: {
    readonly semesterId: string | null;
    readonly search: string | null;
  }): Promise<readonly CalendarEvent[]>;
  saveEvent(event: EventInput): Promise<SaveOutcome>;
  deleteEvent(id: string): Promise<ChangeOutcome>;
  duplicateEvent(id: string): Promise<SaveOutcome>;
  skipDate(skip: {
    readonly eventId: string;
    readonly date: string;
    readonly isSkipped: boolean;
  }): Promise<ChangeOutcome>;
  semesters(): Promise<EventSemesters>;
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
