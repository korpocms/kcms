import { dayOf } from "../../../../core/clock/public-api/wall-clock";
import { latestData } from "../../../../core/query/public-api/read";
import { useRead } from "../../../../core/query/public-api/use-read";
import type {
  ChargierenFacade,
  VisitEntry,
} from "../../domain/public-api/chargieren-facade";
import type { VisitItem, VisitsState } from "../views/visits-view";
import { visitsRead } from "./chargieren-queries";

/**
 * The Chargiertermine of the host, newest first. dateHref is the address
 * of the page of one. A failed refresh keeps showing what is known.
 */
export function useVisitsViewModel(
  facade: ChargierenFacade,
  hostId: string,
  dateHref: (slug: string) => string,
): { readonly state: VisitsState } {
  const read = useRead(visitsRead(facade, hostId));
  const data = latestData(read);
  if (data !== undefined) {
    const today = dayOf(new Date().toISOString(), data.timeZone);
    return {
      state: {
        kind: "loaded",
        visits: data.visits.map((visit) => visitItem(visit, today, dateHref)),
      },
    };
  }
  return { state: { kind: read.kind === "failed" ? "failed" : "loading" } };
}

/**
 * A visit as the page of the host shows it. today is YYYY-MM-DD; a
 * Chargiertermin lasts until the end of its day, so it is past only
 * after that.
 */
export function visitItem(
  visit: VisitEntry,
  today: string,
  dateHref: (slug: string) => string,
): VisitItem {
  const [year = 0, month = 0, day = 0] = visit.date.split("-").map(Number);
  return {
    id: visit.id,
    href: dateHref(visit.slug),
    day: { year, month, day },
    name: visit.name,
    participantCount: visit.participantCount,
    isCancelled: visit.isCancelled,
    isPast: visit.date < today,
  };
}
