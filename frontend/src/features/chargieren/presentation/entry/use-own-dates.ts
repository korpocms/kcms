import { latestData } from "../../../../core/query/public-api/read";
import { useRead } from "../../../../core/query/public-api/use-read";
import type { DayRangeEntry } from "../../domain/public-api/chargieren-facade";
import { ownDatesRead } from "../view-models/chargieren-queries";
import { type OwnDate, ownDates } from "../view-models/own-dates";
import {
  type FurtherDateTexts,
  useFurtherDateTexts,
} from "../views/further-date-texts";
import { useChargierenFacade } from "./chargieren-facade-context";

/** A Chargiertermin of the user, with the badge that says so. */
export type OwnDateEntry = OwnDate & {
  readonly badge: ReturnType<FurtherDateTexts["badge"]>;
};

/**
 * The Chargiertermine of a range of days the user takes part in, by
 * start, such as for the start page; none for a user without a member.
 * null asks for nothing, for users who may not see Chargiertermine. After
 * a failure hasFailed is set, and the dates are those known before.
 */
export function useOwnDates(range: DayRangeEntry | null): {
  readonly dates: readonly OwnDateEntry[];
  readonly hasFailed: boolean;
} {
  const facade = useChargierenFacade();
  const texts = useFurtherDateTexts();
  const read = useRead(range === null ? null : ownDatesRead(facade, range));
  const list = latestData(read);
  return {
    dates:
      list === undefined
        ? []
        : ownDates(list, new Date().toISOString()).map((date) => ({
            ...date,
            badge: texts.badge(date.attendance),
          })),
    hasFailed: read.kind === "failed",
  };
}
