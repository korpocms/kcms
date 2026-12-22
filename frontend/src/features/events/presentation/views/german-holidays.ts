/**
 * A German public holiday, nationwide or in some states, or a day such
 * as Christmas Eve that people treat like one.
 */
export type GermanHoliday =
  | "newYear"
  | "epiphany"
  | "goodFriday"
  | "easterSunday"
  | "easterMonday"
  | "labourDay"
  | "ascension"
  | "whitSunday"
  | "whitMonday"
  | "corpusChristi"
  | "assumption"
  | "germanUnity"
  | "reformationDay"
  | "allSaints"
  | "repentanceDay"
  | "christmasEve"
  | "christmasDay"
  | "boxingDay"
  | "newYearsEve";

/**
 * The German holidays of a year, by date YYYY-MM-DD, without saying
 * where each applies.
 */
export function germanHolidays(
  year: number,
): ReadonlyMap<string, GermanHoliday> {
  const easter = easterSunday(year);
  const fromEaster = (days: number): string =>
    isoDate(new Date(easter.getTime() + days * 86_400_000));
  const fixed = (month: number, day: number): string =>
    isoDate(new Date(Date.UTC(year, month - 1, day)));
  return new Map<string, GermanHoliday>([
    [fixed(1, 1), "newYear"],
    [fixed(1, 6), "epiphany"],
    [fromEaster(-2), "goodFriday"],
    [fromEaster(0), "easterSunday"],
    [fromEaster(1), "easterMonday"],
    [fixed(5, 1), "labourDay"],
    [fromEaster(39), "ascension"],
    [fromEaster(49), "whitSunday"],
    [fromEaster(50), "whitMonday"],
    [fromEaster(60), "corpusChristi"],
    [fixed(8, 15), "assumption"],
    [fixed(10, 3), "germanUnity"],
    [fixed(10, 31), "reformationDay"],
    [fixed(11, 1), "allSaints"],
    [repentanceDay(year), "repentanceDay"],
    [fixed(12, 24), "christmasEve"],
    [fixed(12, 25), "christmasDay"],
    [fixed(12, 26), "boxingDay"],
    [fixed(12, 31), "newYearsEve"],
  ]);
}

/** Gregorian Easter Sunday (anonymous Gregorian algorithm), at UTC midnight. */
function easterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day));
}

/** Buß- und Bettag: the last Wednesday before 23 November. */
function repentanceDay(year: number): string {
  const wednesday = 3;
  const day = new Date(Date.UTC(year, 10, 22));
  const back = (day.getUTCDay() - wednesday + 7) % 7;
  return isoDate(new Date(Date.UTC(year, 10, 22 - back)));
}

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}
