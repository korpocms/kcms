import type {
  DateListEntry,
  DayRangeEntry,
  ListedDateEntry,
} from "../../domain/public-api/chargieren-facade";
import type { Attendance } from "../views/further-date-texts";
import { attendanceOf, isPast } from "./further-date";

/** The most days one list may span. */
const MAX_DAYS = 400;
const DAY_MS = 24 * 60 * 60 * 1000;

/** The Chargiertermine of a range of days the user takes part in, by start. */
export type OwnDateList = {
  readonly dates: readonly ListedDateEntry[];
  readonly timeZone: string;
};

/**
 * A Chargiertermin the user takes part in, for a page that shows it among
 * other dates. date is its day in the instance's time zone, YYYY-MM-DD;
 * the title names the host too. locationName may be empty.
 */
export type OwnDate = {
  readonly id: string;
  readonly slug: string;
  readonly date: string;
  readonly startsAt: string;
  readonly isAllDay: boolean;
  readonly title: string;
  readonly locationName: string;
  readonly attendance: Attendance;
  readonly isCancelled: boolean;
  /** Once its day is over. */
  readonly isPast: boolean;
};

/**
 * The range in parts a list may span, such as for a semester that nobody
 * recorded a successor for.
 */
export function listRanges(range: DayRangeEntry): readonly DayRangeEntry[] {
  const end = daysAfter(range.from, MAX_DAYS);
  return end < range.to
    ? [
        { from: range.from, to: end },
        ...listRanges({ from: end, to: range.to }),
      ]
    : [range];
}

/** What the lists hold of the user's own Chargiertermine. */
export function ownDateList(lists: readonly DateListEntry[]): OwnDateList {
  return {
    dates: lists.flatMap((list) =>
      list.dates.filter((date) => date.isParticipant),
    ),
    timeZone: lists[0]?.timeZone ?? "UTC",
  };
}

export function ownDates(list: OwnDateList, now: string): readonly OwnDate[] {
  return list.dates.map((date) => {
    const isDatePast = isPast(date, list.timeZone, now);
    return {
      id: date.id,
      slug: date.slug,
      date: date.date,
      startsAt: date.startsAt,
      isAllDay: date.isAllDay,
      title: [date.name, date.host?.name ?? ""]
        .filter((part) => part !== "")
        .join(" · "),
      locationName: date.location,
      attendance: attendanceOf(date, isDatePast),
      isCancelled: date.isCancelled,
      isPast: isDatePast,
    };
  });
}

function daysAfter(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS)
    .toISOString()
    .slice(0, 10);
}
