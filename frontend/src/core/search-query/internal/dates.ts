import { listed, TODAY } from "./catalogue";
import type { DateRange, DateRelation } from "./model";

/** The first and last day a written date covers, as YYYY-MM-DD. */
export type DaySpan = { readonly first: string; readonly last: string };

const pad = (value: number, length = 2): string =>
  String(value).padStart(length, "0");

const format = (date: Date): string =>
  `${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;

/** A UTC date at midnight, also for years below 100. */
function utc(year: number, month: number, day: number): Date {
  const date = new Date(Date.UTC(2000, 0, 1));
  date.setUTCFullYear(year, month - 1, day);
  return date;
}

/** The day count days after a day, YYYY-MM-DD; negative counts go back. */
export function addDays(day: string, count: number): string {
  const [year = 0, month = 1, date = 1] = day.split("-").map(Number);
  return format(utc(year, month, date + count));
}

function daysInMonth(year: number, month: number): number {
  return utc(year, month + 1, 0).getUTCDate();
}

const YEAR_MIN = 1000;
const YEAR_MAX = 9999;

function monthSpan(year: number, month: number): DaySpan | null {
  if (month < 1 || month > 12 || year < YEAR_MIN || year > YEAR_MAX) {
    return null;
  }
  return {
    first: format(utc(year, month, 1)),
    last: format(utc(year, month, daysInMonth(year, month))),
  };
}

function daySpan(year: number, month: number, day: number): DaySpan | null {
  if (
    monthSpan(year, month) === null ||
    day < 1 ||
    day > daysInMonth(year, month)
  ) {
    return null;
  }
  const date = format(utc(year, month, day));
  return { first: date, last: date };
}

/**
 * The days a written date covers: German (01.12.2025, 12.2025) or ISO
 * (2025-12-01, 2025-12), a year (2025), or heute / today, which is
 * today. Any other form, such as 01-12-2025, or an impossible date such
 * as 31.02.2025, is null (PRD 011, "Dates filter by the date that
 * matters").
 */
export function parseDate(value: string, today: string): DaySpan | null {
  if (listed([TODAY], value) !== null) {
    return { first: today, last: today };
  }
  let match = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/u.exec(value);
  if (match !== null) {
    return daySpan(Number(match[3]), Number(match[2]), Number(match[1]));
  }
  match = /^(\d{1,2})\.(\d{4})$/u.exec(value);
  if (match !== null) {
    return monthSpan(Number(match[2]), Number(match[1]));
  }
  match = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(value);
  if (match !== null) {
    return daySpan(Number(match[1]), Number(match[2]), Number(match[3]));
  }
  match = /^(\d{4})-(\d{2})$/u.exec(value);
  if (match !== null) {
    return monthSpan(Number(match[1]), Number(match[2]));
  }
  match = /^(\d{4})$/u.exec(value);
  if (match !== null) {
    const year = Number(match[1]);
    return year < YEAR_MIN
      ? null
      : { first: `${match[1]}-01-01`, last: `${match[1]}-12-31` };
  }
  return null;
}

/**
 * The inclusive range a date keyword means: after and before exclude the
 * whole written span, so nach:2025 starts on 2026-01-01 and vor:2025
 * ends on 2024-12-31; since and until include it; in is the span.
 */
export function rangeOf(relation: DateRelation, span: DaySpan): DateRange {
  switch (relation) {
    case "after":
      return { from: addDays(span.last, 1) };
    case "before":
      return { to: addDays(span.first, -1) };
    case "since":
      return { from: span.first };
    case "until":
      return { to: span.last };
    case "in":
      return { from: span.first, to: span.last };
  }
}

/**
 * The ranges outside a range, for an excluded date such as -in:2025:
 * before it or after it. An open range has one side; a range open on
 * both ends has none.
 */
export function complementOf(range: DateRange): DateRange[] {
  const ranges: DateRange[] = [];
  if (range.from !== undefined) {
    ranges.push({ to: addDays(range.from, -1) });
  }
  if (range.to !== undefined) {
    ranges.push({ from: addDays(range.to, 1) });
  }
  return ranges;
}
