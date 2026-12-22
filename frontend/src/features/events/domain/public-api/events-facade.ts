import type { RpcClient } from "../../../../core/network/public-api/rpc-client";
import { createEventsAssembly } from "../internal/assembly/events-assembly";
import type {
  CalendarEvent,
  ChangeOutcome,
  EventInput,
  EventSemesters,
  FeedLinks,
  Obligation,
  Recurrence,
  SaveOutcome,
} from "../model/events";

/** An event, or a whole series, with its times in UTC and its time zone. */
export type EventEntry = CalendarEvent;

/** How an event repeats. */
export type RecurrenceEntry = Recurrence;

/** A new or changed event; id is null for a new one. */
export type EventDraft = EventInput;

/** The semesters to filter events by, and the current one. */
export type EventSemesterChoices = EventSemesters;

/** How binding an event is. */
export type ObligationEntry = Obligation;

/** The public and the personal calendar feed. */
export type FeedLinksEntry = FeedLinks;

/** How a change ended. */
export type EventsChangeOutcome = ChangeOutcome;

/** How saving ended: done with the ID of the saved one, or not done. */
export type EventsSaveOutcome = SaveOutcome;

/**
 * The Events feature for the rest of the frontend (PRD 007): events,
 * Verbindlichkeiten, and calendar feeds.
 */
export type EventsFacade = {
  /**
   * The events of a semester, or of all semesters when semesterId is
   * null, by start. A search that is not blank covers every semester.
   */
  events(
    semesterId: string | null,
    search: string,
  ): Promise<readonly EventEntry[]>;
  /** Creates an event when id is null, otherwise changes the whole series. */
  saveEvent(event: EventDraft): Promise<EventsSaveOutcome>;
  deleteEvent(id: string): Promise<EventsChangeOutcome>;
  /** Creates a copy that is neither cancelled nor skips dates. */
  duplicateEvent(id: string): Promise<EventsSaveOutcome>;
  /** Skips a day of a series, YYYY-MM-DD, or takes that back. */
  skipDate(
    eventId: string,
    date: string,
    isSkipped: boolean,
  ): Promise<EventsChangeOutcome>;
  semesters(): Promise<EventSemesterChoices>;
  obligations(): Promise<readonly ObligationEntry[]>;
  /** Creates a Verbindlichkeit at the end when id is null, otherwise changes it. */
  saveObligation(
    id: string | null,
    displayName: string,
    abbreviation: string,
  ): Promise<EventsSaveOutcome>;
  /** Puts the Verbindlichkeiten in the order of the IDs. */
  reorderObligations(ids: readonly string[]): Promise<EventsChangeOutcome>;
  /** Deletes a Verbindlichkeit that no event uses. */
  deleteObligation(id: string): Promise<EventsChangeOutcome>;
  /** The feeds; the personal URL only when this call created it. */
  feeds(): Promise<FeedLinksEntry>;
  /** Replaces the personal feed URL; the old one stops working at once. */
  renewFeed(): Promise<FeedLinksEntry>;
};

/**
 * Creates the facade on the API client of the installation.
 */
export function createEventsFacade(rpc: RpcClient): EventsFacade {
  const assembly = createEventsAssembly(rpc);
  const gateway = () => assembly.gateway();
  return {
    events: (semesterId, search) =>
      gateway().events({
        semesterId,
        search: search.trim() === "" ? null : search.trim(),
      }),
    saveEvent: (event) =>
      gateway().saveEvent({
        ...event,
        title: event.title.trim(),
        description: event.description.trim(),
        locationName: event.locationName.trim(),
        address: event.address.trim(),
        dressCode: event.dressCode.trim(),
      }),
    deleteEvent: (id) => gateway().deleteEvent(id),
    duplicateEvent: (id) => gateway().duplicateEvent(id),
    skipDate: (eventId, date, isSkipped) =>
      gateway().skipDate({ eventId, date, isSkipped }),
    semesters: () => gateway().semesters(),
    obligations: () => gateway().obligations(),
    saveObligation: (id, displayName, abbreviation) =>
      gateway().saveObligation({
        id,
        displayName: displayName.trim(),
        abbreviation: abbreviation.trim(),
      }),
    reorderObligations: (ids) => gateway().reorderObligations(ids),
    deleteObligation: (id) => gateway().deleteObligation(id),
    feeds: () => gateway().feeds(),
    renewFeed: () => gateway().renewFeed(),
  };
}
