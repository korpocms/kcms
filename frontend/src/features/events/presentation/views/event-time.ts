import type { eventsMessages } from "../messages/events-messages";

const DAY_MS = 24 * 60 * 60 * 1000;

/** The words of times on screen, from the feature's messages. */
export type TimeWords = (typeof eventsMessages)["de-DE"]["time"];

/**
 * What a clock and a calendar show at a moment in a time zone. weekday
 * counts from 0 for Sunday.
 */
export type WallClock = {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly weekday: number;
  readonly hour: number;
  readonly minute: number;
};

/**
 * The wall clock of a UTC timestamp in an IANA time zone, whatever the
 * browser's zone.
 */
export function wallClock(at: string, timeZone: string): WallClock {
  const parts = new Map(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      hourCycle: "h23",
    })
      .formatToParts(new Date(at))
      .map((part) => [part.type, Number(part.value)]),
  );
  const [year = 0, month = 0, day = 0] = (
    ["year", "month", "day"] as const
  ).map((type) => parts.get(type));
  return {
    year,
    month,
    day,
    weekday: new Date(Date.UTC(year, month - 1, day)).getUTCDay(),
    hour: parts.get("hour") ?? 0,
    minute: parts.get("minute") ?? 0,
  };
}

/** The day of a timestamp in the zone, YYYY-MM-DD. */
export function dayOf(at: string, timeZone: string): string {
  const clock = wallClock(at, timeZone);
  return `${clock.year}-${pad(clock.month)}-${pad(clock.day)}`;
}

/**
 * Midnight at the start of a day, YYYY-MM-DD, in the zone as a UTC
 * timestamp.
 */
export function startOfDay(date: string, timeZone: string): string {
  return momentAt(date, "00:00", timeZone);
}

/**
 * The last second of a day, YYYY-MM-DD, in the zone as a UTC timestamp:
 * midnight of the next day minus one second.
 */
export function endOfDay(date: string, timeZone: string): string {
  const next = new Date(Date.parse(`${date}T00:00:00Z`) + DAY_MS)
    .toISOString()
    .slice(0, 10);
  return new Date(Date.parse(startOfDay(next, timeZone)) - 1000).toISOString();
}

/**
 * A wall-clock time, HH:MM, on a day, YYYY-MM-DD, in the zone as a UTC
 * timestamp.
 */
export function momentAt(date: string, time: string, timeZone: string): string {
  const guess = Date.parse(`${date}T${time}:00Z`);
  const clock = wallClock(new Date(guess).toISOString(), timeZone);
  const offset =
    Date.UTC(clock.year, clock.month - 1, clock.day, clock.hour, clock.minute) -
    guess;
  return new Date(guess - offset).toISOString();
}

/**
 * The start time as a Verbindung writes it (PRD 007): "20 Uhr s.t." on
 * the full hour, "20 Uhr c.t." at a quarter past, else "19:30 Uhr";
 * compact without "Uhr".
 */
export function startText(
  clock: WallClock,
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
export function endText(clock: WallClock, words: TimeWords): string {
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
export function weekdayText(clock: WallClock, words: TimeWords): string {
  return words.weekdays[clock.weekday] ?? "";
}

/** A day with its weekday: "Sa, 16.01.2027", compact "Sa, 16.01.". */
export function dayText(
  clock: WallClock,
  words: TimeWords,
  isCompact: boolean,
): string {
  const date = `${pad(clock.day)}.${pad(clock.month)}.`;
  return `${words.weekdays[clock.weekday]}, ${isCompact ? date : `${date}${clock.year}`}`;
}

/**
 * When an event takes place, in its time zone: "Sa, 16.01.2027, 20 Uhr
 * c.t. bis 23 Uhr", or with the end day when it ends on another day.
 */
export function whenText(
  event: {
    readonly startsAt: string;
    readonly endsAt: string;
    readonly timeZone: string;
    readonly isAllDay: boolean;
  },
  words: TimeWords,
): string {
  const start = wallClock(event.startsAt, event.timeZone);
  const end = wallClock(event.endsAt, event.timeZone);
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

/** The start of an event for tight spaces: "20 c.t.", or "ganztägig". */
export function compactStartText(
  event: {
    readonly startsAt: string;
    readonly timeZone: string;
    readonly isAllDay: boolean;
  },
  words: TimeWords,
): string {
  return event.isAllDay
    ? words.allDay
    : startText(wallClock(event.startsAt, event.timeZone), words, true);
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}
