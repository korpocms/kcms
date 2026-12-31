const DAY_MS = 24 * 60 * 60 * 1000;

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

function pad(value: number): string {
  return String(value).padStart(2, "0");
}
