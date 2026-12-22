import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import type { EventsFacade } from "../../domain/public-api/events-facade";

/**
 * Every query of events and Verbindlichkeiten starts with this key, so a
 * change can invalidate them all at once.
 */
export const EVENTS_QUERY_KEY = ["events"] as const;

export function eventsQuery(
  facade: EventsFacade,
  semesterId: string | null,
  search: string,
) {
  return queryOptions({
    queryKey: [...EVENTS_QUERY_KEY, "list", semesterId, search],
    queryFn: () => facade.events(semesterId, search),
    // Keeps the list while the next search or semester loads.
    placeholderData: keepPreviousData,
  });
}

export function eventSemestersQuery(facade: EventsFacade) {
  return queryOptions({
    queryKey: [...EVENTS_QUERY_KEY, "semesters"],
    queryFn: () => facade.semesters(),
  });
}

export function obligationsQuery(facade: EventsFacade) {
  return queryOptions({
    queryKey: [...EVENTS_QUERY_KEY, "obligations"],
    queryFn: () => facade.obligations(),
  });
}

/**
 * The feeds, outside EVENTS_QUERY_KEY and never loaded again on their
 * own: the personal URL comes only with the answer that created it.
 */
export function feedsQuery(facade: EventsFacade) {
  return queryOptions({
    queryKey: ["events-feeds"],
    queryFn: () => facade.feeds(),
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: Number.POSITIVE_INFINITY,
  });
}
