import { defineRead } from "../../../../core/query/public-api/read";
import type {
  ChargierenFacade,
  DateListEntry,
  DayRangeEntry,
} from "../../domain/public-api/chargieren-facade";

/**
 * Every read of Chargiertermine starts with this key, so a change can
 * invalidate them all at once.
 */
export const CHARGIEREN_KEY = ["chargieren"] as const;

/**
 * The Chargiertermine of a range of days in the form a page beside them
 * needs; the cache keeps that form.
 */
export const furtherDatesRead = <Data>(
  facade: ChargierenFacade,
  range: DayRangeEntry,
  shown: (list: DateListEntry) => Data,
) =>
  defineRead({
    key: [...CHARGIEREN_KEY, "further", range.from, range.to],
    run: async (signal) => {
      const result = await facade.list(range, signal);
      return result.kind === "success"
        ? { kind: "success" as const, data: shown(result.data) }
        : result;
    },
  });

export const dateRead = (facade: ChargierenFacade, slug: string) =>
  defineRead({
    key: [...CHARGIEREN_KEY, "date", slug],
    run: (signal) => facade.date(slug, signal),
  });

export const visitsRead = (facade: ChargierenFacade, hostId: string) =>
  defineRead({
    key: [...CHARGIEREN_KEY, "visits", hostId],
    run: (signal) => facade.visits(hostId, signal),
  });

/** Outside CHARGIEREN_KEY: no Chargiertermin changes the choices. */
export const choicesRead = (facade: ChargierenFacade) =>
  defineRead({
    key: ["chargieren-choices"],
    run: (signal) => facade.choices(signal),
  });
