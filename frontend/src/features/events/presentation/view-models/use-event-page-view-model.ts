import { useQuery } from "@tanstack/react-query";
import type {
  EventPageEntry,
  EventsFacade,
} from "../../domain/public-api/events-facade";
import type { EventPageItem, EventPageState } from "../views/event-page-view";
import { eventPageQuery } from "./event-queries";

/**
 * The state of the page of an event, or missing when the event does not
 * exist or the caller may not see it; both look the same (ADR 039).
 */
export function useEventPageViewModel(
  facade: EventsFacade,
  slug: string,
): { readonly state: EventPageState } | "missing" {
  const page = useQuery(eventPageQuery(facade, slug));
  if (page.isPending) {
    return { state: { kind: "loading" } };
  }
  if (page.isError) {
    return { state: { kind: "failed" } };
  }
  return page.data === null
    ? "missing"
    : { state: { kind: "loaded", event: eventPageItem(page.data) } };
}

/** The page of an event as the views show it. */
export function eventPageItem(page: EventPageEntry): EventPageItem {
  return {
    ...page,
    place:
      page.address === ""
        ? { kind: "house" }
        : { kind: "address", address: page.address },
    visibility: page.isPublic ? "public" : "internal",
    obligation:
      page.obligation === null
        ? ""
        : `${page.obligation.displayName} (${page.obligation.abbreviation})`,
    repetition:
      page.recurrence === null
        ? { kind: "none" }
        : { kind: "repeats", ...page.recurrence },
    // A single event's next date is the one it already names.
    nextDates:
      page.recurrence === null
        ? []
        : page.nextOccurrences.map(({ startsAt, endsAt, cancelled }) => ({
            startsAt,
            endsAt,
            // A cancelled series says so once, above its dates.
            status: cancelled && !page.isCancelled ? "cancelled" : "takesPlace",
          })),
  };
}
