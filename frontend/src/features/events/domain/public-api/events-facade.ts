import type { RpcClient } from "../../../../core/network/public-api/rpc-client";
import type { RequestResult } from "../../../../core/result/public-api/request-result";
import { createEventsAssembly } from "../internal/assembly/events-assembly";
import type {
  CalendarEvent,
  ChangeOutcome,
  ChangeRefusal,
  EventInput,
  DayRange,
  EventList,
  EventPage,
  FeedLinks,
  Obligation,
  Occurrence,
  OccurrenceList,
  SaveOutcome,
} from "../model/events";

/** An event with its times in UTC and its time zone. */
export type EventEntry = CalendarEvent;

/** A new or changed event; id is null for a new one. */
export type EventDraft = EventInput;

/** Days from a first one up to, but not including, a last one. */
export type DayRangeEntry = DayRange;

/** Events with the instance time zone. */
export type EventListEntry = EventList;

/** One date of an event as the caller may see it. */
export type OccurrenceEntry = Occurrence;

/** The dates of a day range, and whether internal ones are included. */
export type OccurrenceListEntry = OccurrenceList;

/** The page of an event as the caller may see it. */
export type EventPageEntry = EventPage;

/** How binding an event is. */
export type ObligationEntry = Obligation;

/** The public and the personal calendar feed. */
export type FeedLinksEntry = FeedLinks;

/** Why a change was refused. */
export type EventsChangeRefusal = ChangeRefusal;

/** How a change ended. */
export type EventsChangeOutcome = ChangeOutcome;

/** How saving ended: done with the ID of the saved one, or not done. */
export type EventsSaveOutcome = SaveOutcome;

/**
 * The Events feature for the rest of the frontend (PRD 007): events,
 * Verbindlichkeiten, their dates, and calendar feeds.
 */
export type EventsFacade = {
  /**
   * The events of a day range, by start, with the instance time zone. A
   * search that is not blank ignores the range and covers every event.
   */
  events(
    range: DayRangeEntry,
    search: string,
    signal: AbortSignal,
  ): Promise<RequestResult<EventListEntry>>;
  /** Every date of the range the caller may see. */
  occurrences(
    range: DayRangeEntry,
    signal: AbortSignal,
  ): Promise<RequestResult<OccurrenceListEntry>>;
  /** The page of an event, or null if it is missing or hidden. */
  page(
    slug: string,
    signal: AbortSignal,
  ): Promise<RequestResult<EventPageEntry | null>>;
  /** Creates an event when id is null, otherwise changes it. */
  saveEvent(event: EventDraft): Promise<EventsSaveOutcome>;
  deleteEvent(id: string): Promise<EventsChangeOutcome>;
  /** Creates a copy that is not cancelled. */
  duplicateEvent(id: string): Promise<EventsSaveOutcome>;
  obligations(
    signal: AbortSignal,
  ): Promise<RequestResult<readonly ObligationEntry[]>>;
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
  /** The feeds; the first call creates the personal one. */
  feeds(signal: AbortSignal): Promise<RequestResult<FeedLinksEntry>>;
  /** Replaces the personal feed URL; the old one stops working at once. */
  renewFeed(): Promise<RequestResult<FeedLinksEntry>>;
};

/**
 * Creates the facade on the API client of the installation.
 */
export function createEventsFacade(rpc: RpcClient): EventsFacade {
  const assembly = createEventsAssembly(rpc);
  const gateway = () => assembly.gateway();
  return {
    events: (range, search, signal) =>
      gateway().events(
        { ...range, search: search.trim() === "" ? null : search.trim() },
        signal,
      ),
    occurrences: (range, signal) => gateway().occurrences(range, signal),
    page: (slug, signal) => gateway().page(slug, signal),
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
    obligations: (signal) => gateway().obligations(signal),
    saveObligation: (id, displayName, abbreviation) =>
      gateway().saveObligation({
        id,
        displayName: displayName.trim(),
        abbreviation: abbreviation.trim(),
      }),
    reorderObligations: (ids) => gateway().reorderObligations(ids),
    deleteObligation: (id) => gateway().deleteObligation(id),
    feeds: (signal) => gateway().feeds(signal),
    renewFeed: () => gateway().renewFeed(),
  };
}
