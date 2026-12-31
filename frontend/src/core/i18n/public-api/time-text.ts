import { defineCatalog } from "./catalog";

/**
 * The words of times on screen. A feature's catalogue takes them in as
 * time, so every feature shows times the same way.
 */
export type TimeWords = {
  /** The short names of the weekdays from Sunday. */
  readonly weekdays: readonly string[];
  readonly weekdaysFromMonday: readonly string[];
  readonly months: readonly string[];
  readonly monthsShort: readonly string[];
  /** A month, from 1, with its year, such as "Januar 2027". */
  readonly monthTitle: (month: number, year: number) => string;
  readonly oClock: string;
  readonly sharp: string;
  readonly academic: string;
  readonly allDay: string;
  readonly until: string;
  readonly endOfDay: string;
};

const MONTHS = [
  "Januar",
  "Februar",
  "März",
  "April",
  "Mai",
  "Juni",
  "Juli",
  "August",
  "September",
  "Oktober",
  "November",
  "Dezember",
];

const MONTHS_SHORT = MONTHS.map((month) => month.slice(0, 3));

export const timeWords = defineCatalog<TimeWords>({
  "de-DE": {
    weekdays: ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"],
    weekdaysFromMonday: ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"],
    months: MONTHS,
    monthsShort: MONTHS_SHORT,
    monthTitle: (month, year) => `${MONTHS[month - 1]} ${year}`,
    oClock: "Uhr",
    sharp: "s.t.",
    academic: "c.t.",
    allDay: "ganztägig",
    until: "bis",
    endOfDay: "Tagesende",
  },
});

/**
 * What the texts read from a wall clock in the zone of the event. weekday
 * counts from 0 for Sunday.
 */
export type ClockReading = {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly weekday: number;
  readonly hour: number;
  readonly minute: number;
};

/**
 * The start time as a Verbindung writes it (PRD 007): "20 Uhr s.t." on
 * the full hour, "20 Uhr c.t." at a quarter past, else "19:30 Uhr";
 * compact without "Uhr".
 */
export function startText(
  clock: ClockReading,
  words: TimeWords,
  isCompact: boolean,
): string {
  const suffix =
    clock.minute === 0
      ? words.sharp
      : clock.minute === 15
        ? words.academic
        : undefined;
  const time =
    suffix === undefined
      ? `${clock.hour}:${pad(clock.minute)}`
      : String(clock.hour);
  return [time, isCompact ? undefined : words.oClock, suffix]
    .filter((part) => part !== undefined)
    .join(" ");
}

/**
 * An end time, never with s.t. or c.t.: "23 Uhr", "23:15 Uhr", or
 * "Tagesende" for the last minute of the day.
 */
export function endText(clock: ClockReading, words: TimeWords): string {
  if (clock.hour === 23 && clock.minute === 59) {
    return words.endOfDay;
  }
  const time =
    clock.minute === 0
      ? String(clock.hour)
      : `${clock.hour}:${pad(clock.minute)}`;
  return `${time} ${words.oClock}`;
}

/** The short name of the weekday, such as "Sa". */
export function weekdayText(clock: ClockReading, words: TimeWords): string {
  return words.weekdays[clock.weekday] ?? "";
}

/** A day without its weekday: "16.01.2027". */
export function dateText(
  day: Pick<ClockReading, "day" | "month" | "year">,
): string {
  return `${pad(day.day)}.${pad(day.month)}.${day.year}`;
}

/** A day with its weekday: "Sa, 16.01.2027", compact "Sa, 16.01.". */
export function dayText(
  clock: ClockReading,
  words: TimeWords,
  isCompact: boolean,
): string {
  const date = `${pad(clock.day)}.${pad(clock.month)}.`;
  return `${words.weekdays[clock.weekday]}, ${isCompact ? date : `${date}${clock.year}`}`;
}

/**
 * When an event takes place: "Sa, 16.01.2027, 20 Uhr
 * c.t. bis 23 Uhr", or with the end day when it ends on another day.
 */
export function whenText(
  event: {
    readonly start: ClockReading;
    readonly end: ClockReading;
    readonly isAllDay: boolean;
  },
  words: TimeWords,
): string {
  const { start, end } = event;
  const startDay = dayText(start, words, false);
  const endDay = dayText(end, words, false);
  const sameDay = startDay === endDay;
  if (event.isAllDay) {
    return sameDay
      ? `${startDay}, ${words.allDay}`
      : `${startDay} ${words.until} ${endDay}, ${words.allDay}`;
  }
  const from = `${startDay}, ${startText(start, words, false)}`;
  return sameDay
    ? `${from} ${words.until} ${endText(end, words)}`
    : `${from} ${words.until} ${endDay}, ${endText(end, words)}`;
}

/**
 * The hours of an event without its day: "20 Uhr c.t. bis 23 Uhr", or
 * "ganztägig".
 */
export function hoursText(
  event: {
    readonly start: ClockReading;
    readonly end: ClockReading;
    readonly isAllDay: boolean;
  },
  words: TimeWords,
): string {
  return event.isAllDay
    ? words.allDay
    : `${startText(event.start, words, false)} ${words.until} ${endText(event.end, words)}`;
}

/** The start of an event for tight spaces: "20 c.t.", or "ganztägig". */
export function compactStartText(
  event: {
    readonly start: ClockReading;
    readonly isAllDay: boolean;
  },
  words: TimeWords,
): string {
  return event.isAllDay ? words.allDay : startText(event.start, words, true);
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}
