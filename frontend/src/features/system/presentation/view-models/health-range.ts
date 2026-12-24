/**
 * A range of the Health page, the hours up to now: the last 24 hours, or
 * the last 7, 30, or 90 days.
 */
export type HealthRange = "24h" | "7d" | "30d" | "90d";

/** The ranges to choose from, from the shortest to the longest. */
export const HEALTH_RANGES: readonly HealthRange[] = [
  "24h",
  "7d",
  "30d",
  "90d",
];

/** The range of the page while the address names none. */
export const DEFAULT_HEALTH_RANGE: HealthRange = "7d";

/**
 * The range of the Health page in the address of its page; it is left
 * out while it is the default.
 */
export type HealthSearch = {
  readonly range?: HealthRange;
};

const HOUR_MS = 3_600_000;

const RANGE_HOURS: Readonly<Record<HealthRange, number>> = {
  "24h": 24,
  "7d": 7 * 24,
  "30d": 30 * 24,
  "90d": 90 * 24,
};

/**
 * The search of the address with a known range; anything else is
 * dropped, so it takes its default.
 */
export function parseHealthSearch(
  search: Record<string, unknown>,
): HealthSearch {
  const range = HEALTH_RANGES.find((known) => known === search.range);
  return range === undefined || range === DEFAULT_HEALTH_RANGE ? {} : { range };
}

/** The range a search names. */
export function healthRangeOf(search: HealthSearch): HealthRange {
  return search.range ?? DEFAULT_HEALTH_RANGE;
}

/** The search that names a range. */
export function healthSearchOf(range: HealthRange): HealthSearch {
  return range === DEFAULT_HEALTH_RANGE ? {} : { range };
}

/**
 * The whole UTC hours of a range at now: up to the end of the current
 * hour, so the hour that runs now is included, and back by the length of
 * the range.
 */
export function healthWindow(
  range: HealthRange,
  now: Date,
): { readonly from: Date; readonly to: Date } {
  const to = (Math.floor(now.getTime() / HOUR_MS) + 1) * HOUR_MS;
  return {
    from: new Date(to - RANGE_HOURS[range] * HOUR_MS),
    to: new Date(to),
  };
}

/** The starts of the hours of a window, in Unix seconds. */
export function hoursOf(window: {
  readonly from: Date;
  readonly to: Date;
}): readonly number[] {
  const count = (window.to.getTime() - window.from.getTime()) / HOUR_MS;
  const first = window.from.getTime() / 1000;
  return Array.from({ length: count }, (_, hour) => first + hour * 3600);
}
