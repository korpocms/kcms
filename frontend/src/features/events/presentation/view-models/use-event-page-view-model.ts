import { wallClock } from "../../../../core/clock/public-api/wall-clock";
import { useRead } from "../../../../core/query/public-api/use-read";
import type {
  EventPageEntry,
  EventsFacade,
} from "../../domain/public-api/events-facade";
import type { EventPageItem, EventPageState } from "../views/event-page-view";
import { eventPageRead } from "./event-queries";

/**
 * The state of the page of an event, or missing when the event does not
 * exist or the caller may not see it; both look the same (ADR 039).
 */
export function useEventPageViewModel(
  facade: EventsFacade,
  slug: string,
): { readonly state: EventPageState } | "missing" {
  const page = useRead(eventPageRead(facade, slug));
  switch (page.kind) {
    case "idle":
    case "loading":
      return { state: { kind: "loading" } };
    case "failed":
      return { state: { kind: "failed" } };
    case "loaded":
      return page.data === null
        ? "missing"
        : { state: { kind: "loaded", event: eventPageItem(page.data) } };
  }
}

/** The page of an event as the views show it. */
export function eventPageItem(page: EventPageEntry): EventPageItem {
  return {
    title: page.title,
    start: wallClock(page.startsAt, page.timeZone),
    end: wallClock(page.endsAt, page.timeZone),
    isAllDay: page.isAllDay,
    locationName: page.locationName,
    place:
      page.address === ""
        ? { kind: "house" }
        : { kind: "address", address: page.address },
    dressCode: page.dressCode,
    description: page.description,
    visibility: page.isPublic ? "public" : "internal",
    isCancelled: page.isCancelled,
    obligation:
      page.obligation === null
        ? ""
        : `${page.obligation.displayName} (${page.obligation.abbreviation})`,
  };
}
