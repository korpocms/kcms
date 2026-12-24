/**
 * The calendar day of an instant in a time zone, as YYYY-MM-DD, such as
 * "2026-12-23" for 2026-12-22T23:30:00Z in Europe/Berlin. Dates in search
 * queries are days in the instance's time zone, not in the browser's
 * (ADR 042).
 */
export function dayIn(timeZone: string, instant: Date): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);
  const part = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((candidate) => candidate.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}
