import type { FoundingDate } from "./organizations";

/**
 * A founding date as the register writes it (PRD 015): "06.12.1853" with
 * its day, "12.1853" with only its month, and "1853" with only its year.
 * A day without its month is left out.
 */
export function foundingDateText(date: FoundingDate): string {
  const year = String(date.year).padStart(4, "0");
  if (date.month === null) {
    return year;
  }
  const month = `${twoDigits(date.month)}.${year}`;
  return date.day === null ? month : `${twoDigits(date.day)}.${month}`;
}

function twoDigits(value: number): string {
  return String(value).padStart(2, "0");
}
