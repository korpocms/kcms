/**
 * A public holiday observed in all German states.
 */
export type GermanHoliday =
  | "newYear"
  | "goodFriday"
  | "easterMonday"
  | "labourDay"
  | "ascension"
  | "whitMonday"
  | "germanUnity"
  | "christmasDay"
  | "boxingDay";

/**
 * The nationwide German public holidays of a year, by date YYYY-MM-DD.
 */
// ponytail: nationwide only; state holidays (Fronleichnam, Reformationstag, …) need the association's state.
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
    [fromEaster(-2), "goodFriday"],
    [fromEaster(1), "easterMonday"],
    [fixed(5, 1), "labourDay"],
    [fromEaster(39), "ascension"],
    [fromEaster(50), "whitMonday"],
    [fixed(10, 3), "germanUnity"],
    [fixed(12, 25), "christmasDay"],
    [fixed(12, 26), "boxingDay"],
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

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}
