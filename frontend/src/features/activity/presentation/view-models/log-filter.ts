import type {
  ActivityLogFilter,
  ActivityLogLevel,
} from "../../domain/public-api/activity-facade";

/**
 * The levels a filter can start at, from the least to the most severe,
 * in the order the level filter offers them.
 */
export const LOG_LEVELS: readonly ActivityLogLevel[] = [
  "debug",
  "info",
  "notice",
  "warning",
  "error",
  "critical",
  "alert",
  "emergency",
];

/** How many days back the log shows by default. */
const DEFAULT_DAYS = 7;

/** The level the log starts at by default. */
const DEFAULT_LEVEL: ActivityLogLevel = "warning";

/** A day of the form YYYY-MM-DD. */
const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** A correlation ID: 32 lower-case hexadecimal digits. */
const CORRELATION = /^[0-9a-f]{32}$/;

/** The longest channel the API accepts. */
const MAX_CHANNEL_LENGTH = 64;

/**
 * The filter of the log as the address of the page carries it, so a
 * reload keeps it and a link leads to it. A missing key means its
 * default: warnings and more severe entries of the last seven days. An
 * empty from shows entries of every day.
 */
export type LogSearch = {
  readonly minLevel?: ActivityLogLevel;
  readonly channel?: string;
  /** The first day shown, YYYY-MM-DD, or empty for no first day. */
  readonly from?: string;
  /** The last day shown, YYYY-MM-DD. */
  readonly to?: string;
  /** Only entries of the request or job with this correlation ID. */
  readonly correlation?: string;
};

/**
 * The filter of the log with every default applied. Empty text means no
 * restriction; days have the form YYYY-MM-DD.
 */
export type LogFilterValues = {
  readonly minLevel: ActivityLogLevel;
  readonly channel: string;
  readonly from: string;
  readonly to: string;
  readonly correlation: string;
};

/**
 * The filter keys of an address, without unknown keys and invalid
 * values, which then take their default.
 */
export function parseLogSearch(search: Record<string, unknown>): LogSearch {
  const { minLevel, channel, from, to, correlation } = search;
  return {
    ...(isLevel(minLevel) ? { minLevel } : {}),
    ...(typeof channel === "string" &&
    channel !== "" &&
    channel.length <= MAX_CHANNEL_LENGTH
      ? { channel }
      : {}),
    ...(from === "" || isDay(from) ? { from } : {}),
    ...(isDay(to) ? { to } : {}),
    ...(isCorrelation(correlation) ? { correlation } : {}),
  };
}

/**
 * The filter an address shows on the given day.
 */
export function logFilterValues(
  search: LogSearch,
  today: Date,
): LogFilterValues {
  return {
    minLevel: search.minLevel ?? DEFAULT_LEVEL,
    channel: search.channel ?? "",
    from: search.from ?? defaultFrom(today),
    to: search.to ?? "",
    correlation: search.correlation ?? "",
  };
}

/**
 * The address of a filter: only the keys that differ from the default,
 * so the default filter has a plain address and moves on with the days.
 */
export function logSearchOf(values: LogFilterValues, today: Date): LogSearch {
  return {
    ...(values.minLevel === DEFAULT_LEVEL ? {} : { minLevel: values.minLevel }),
    ...(values.channel === "" ? {} : { channel: values.channel }),
    ...(values.from === defaultFrom(today) ? {} : { from: values.from }),
    ...(values.to === "" ? {} : { to: values.to }),
    ...(values.correlation === "" ? {} : { correlation: values.correlation }),
  };
}

/**
 * The filter the API is asked with. From is the start of its day and to
 * the start of the day after, as the browser's clock shows them, so the
 * last day is included whole.
 */
export function activityLogFilter(values: LogFilterValues): ActivityLogFilter {
  return {
    minLevel: values.minLevel,
    channel: values.channel === "" ? null : values.channel,
    from: startOfDay(values.from, 0),
    to: startOfDay(values.to, 1),
    correlation: values.correlation === "" ? null : values.correlation,
  };
}

/** Whether a text is a correlation ID: 32 characters of 0–9 and a–f. */
export function isCorrelation(value: unknown): value is string {
  return typeof value === "string" && CORRELATION.test(value);
}

/** The first day of the default filter: seven days before today. */
function defaultFrom(today: Date): string {
  return dayOf(
    new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() - DEFAULT_DAYS,
    ),
  );
}

/** The local day of a time as YYYY-MM-DD. */
export function dayOf(time: Date): string {
  const month = String(time.getMonth() + 1).padStart(2, "0");
  const day = String(time.getDate()).padStart(2, "0");
  return `${time.getFullYear()}-${month}-${day}`;
}

/**
 * Local midnight at the start of a day plus some days, or null for an
 * empty or invalid day.
 */
export function startOfDay(day: string, plusDays: number): Date | null {
  const match = DAY.exec(day);
  if (match === null || !isDay(day)) {
    return null;
  }
  return new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]) + plusDays,
  );
}

function isLevel(value: unknown): value is ActivityLogLevel {
  return LOG_LEVELS.some((level) => level === value);
}

/** Whether a value is a day of the calendar of the form YYYY-MM-DD. */
function isDay(value: unknown): value is string {
  if (typeof value !== "string") {
    return false;
  }
  const match = DAY.exec(value);
  if (match === null) {
    return false;
  }
  const [year, month, day] = [
    Number(match[1]),
    Number(match[2]),
    Number(match[3]),
  ];
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}
