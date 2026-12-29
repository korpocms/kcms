import { defineRead } from "../../../../core/query/public-api/read";
import type {
  DayRangeEntry,
  EventsFacade,
} from "../../domain/public-api/events-facade";

/**
 * Every read of events and Verbindlichkeiten starts with this key, so a
 * change can invalidate them all at once.
 */
export const EVENTS_KEY = ["events"] as const;

export const eventsRead = (
  facade: EventsFacade,
  range: DayRangeEntry,
  search: string,
) =>
  defineRead({
    key: [...EVENTS_KEY, "list", range.from, range.to, search],
    run: (signal) => facade.events(range, search, signal),
    // Keeps the list while the next search loads.
    keepsPrevious: true,
  });

export const occurrencesRead = (facade: EventsFacade, range: DayRangeEntry) =>
  defineRead({
    key: [...EVENTS_KEY, "occurrences", range.from, range.to],
    run: (signal) => facade.occurrences(range, signal),
  });

export const eventPageRead = (facade: EventsFacade, slug: string) =>
  defineRead({
    key: [...EVENTS_KEY, "page", slug],
    run: (signal) => facade.page(slug, signal),
  });

export const obligationsRead = (facade: EventsFacade) =>
  defineRead({
    key: [...EVENTS_KEY, "obligations"],
    run: (signal) => facade.obligations(signal),
  });

/**
 * The feeds, outside EVENTS_KEY and never loaded again on their own: the
 * personal URL comes only with the answer that created it.
 */
export const feedsRead = (facade: EventsFacade) =>
  defineRead({
    key: ["events-feeds"],
    run: (signal) => facade.feeds(signal),
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: Number.POSITIVE_INFINITY,
  });
