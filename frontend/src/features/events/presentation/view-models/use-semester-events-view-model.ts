import { useRead } from "../../../../core/query/public-api/use-read";
import type {
  EventsFacade,
  OccurrenceEntry,
} from "../../domain/public-api/events-facade";
import type { SemesterEventsState } from "../views/semester-events-view";
import { occurrencesRead } from "./event-queries";
import { EVENT_PAGES } from "./use-occurrences-view-model";

/**
 * The events that took place from from to before to, each YYYY-MM-DD,
 * up to yesterday, oldest first. Cancelled dates are left out.
 */
export function useSemesterEventsViewModel(
  facade: EventsFacade,
  from: string,
  to: string,
): SemesterEventsState {
  const now = new Date();
  const today = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
  const occurrences = useRead(occurrencesRead(facade, { from, to }));
  switch (occurrences.kind) {
    case "idle":
    case "loading":
      return { kind: "loading" };
    case "failed":
      return { kind: "failed" };
    case "loaded":
      return {
        kind: "loaded",
        events: occurrences.data.occurrences
          .filter(
            (occurrence) => occurrence.date < today && !occurrence.isCancelled,
          )
          .map(semesterEvent),
      };
  }
}

function semesterEvent(occurrence: OccurrenceEntry) {
  return {
    id: `${occurrence.eventId}|${occurrence.date}`,
    date: occurrence.date,
    title: occurrence.title,
    href: `${EVENT_PAGES}${occurrence.slug}`,
    locationName: occurrence.locationName,
  };
}
