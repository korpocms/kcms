import { latestData } from "../../../../core/query/public-api/read";
import { useRead } from "../../../../core/query/public-api/use-read";
import type { OccurrenceEntry } from "../../domain/public-api/events-facade";
import { occurrencesRead } from "../view-models/event-queries";
import { useEventsFacade } from "./events-facade-context";

/**
 * The event dates the caller sees from from to before to, each
 * YYYY-MM-DD, by start, such as for the timeline of the start page.
 * Undefined while loading or after a failure.
 */
export function useOccurrences(
  from: string,
  to: string,
): readonly OccurrenceEntry[] | undefined {
  return latestData(useRead(occurrencesRead(useEventsFacade(), { from, to })))
    ?.occurrences;
}
