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

/**
 * The quick ranges of the time filter, from the shortest to the longest,
 * in the order the time filter offers them. Each reaches back from now;
 * all has no start, so it shows every stored entry, which retention
 * keeps for 90 days.
 */
export const QUICK_RANGES = [
  "5m",
  "15m",
  "30m",
  "1h",
  "3h",
  "6h",
  "12h",
  "24h",
  "2d",
  "7d",
  "30d",
  "all",
] as const;

/** A quick range of the time filter, such as the last 15 minutes. */
export type QuickRange = (typeof QUICK_RANGES)[number];

const MINUTE_MS = 60_000;

/**
 * How many minutes each quick range reaches back. A day is 24 hours,
 * whatever the calendar says, so a range across a change to or from
 * daylight saving time starts an hour off the same clock time.
 */
const QUICK_RANGE_MINUTES: Record<Exclude<QuickRange, "all">, number> = {
  "5m": 5,
  "15m": 15,
  "30m": 30,
  "1h": 60,
  "3h": 3 * 60,
  "6h": 6 * 60,
  "12h": 12 * 60,
  "24h": 24 * 60,
  "2d": 2 * 24 * 60,
  "7d": 7 * 24 * 60,
  "30d": 30 * 24 * 60,
};

/** The quick range the log shows by default. */
const DEFAULT_RANGE: QuickRange = "7d";

/** The level the log starts at by default. */
const DEFAULT_LEVEL: ActivityLogLevel = "warning";

/** A day of the form YYYY-MM-DD. */
const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** A moment of RFC 3339 with its offset, such as 2026-12-15T07:00:00.000Z. */
const MOMENT =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

/** The longest channel the API accepts. */
const MAX_CHANNEL_LENGTH = 64;

/** The longest correlation text the API accepts. */
export const MAX_CORRELATION_LENGTH = 128;

/**
 * The time the log shows: a quick range that reaches back from now, or
 * an exact range whose start or end may be open.
 */
export type TimeSelection =
  | { readonly kind: "quick"; readonly range: QuickRange }
  | {
      readonly kind: "exact";
      readonly from: Date | null;
      readonly to: Date | null;
    };

/**
 * The times a filter shows at a given moment: from its start, or from
 * the oldest entry, up to its end, which is the first time no longer
 * shown, or up to the newest entry.
 */
export type TimeWindow = {
  readonly from: Date | null;
  readonly to: Date | null;
};

/**
 * The filter of the log as the address of the page carries it, so a
 * reload keeps it and a link leads to it. A missing key means its
 * default: warnings and more severe entries of the last seven days.
 * range names a quick range and wins over from and to, which are the
 * moments of an exact range. Older addresses carry days of the form
 * YYYY-MM-DD in from and to, and an empty from for every day; they are
 * still read.
 */
export type LogSearch = {
  readonly minLevel?: ActivityLogLevel;
  readonly channel?: string;
  /** Only entries of the request or job with this correlation text. */
  readonly correlation?: string;
  readonly range?: QuickRange;
  /** The start of an exact range, an RFC 3339 moment. */
  readonly from?: string;
  /** The first moment after an exact range, an RFC 3339 moment. */
  readonly to?: string;
};

/**
 * The filter of the log with every default applied. An empty channel or
 * correlation means no restriction.
 */
export type LogFilterValues = {
  readonly minLevel: ActivityLogLevel;
  readonly channel: string;
  readonly correlation: string;
  readonly time: TimeSelection;
};

/**
 * The filter keys of an address, without unknown keys and invalid
 * values, which then take their default.
 */
export function parseLogSearch(search: Record<string, unknown>): LogSearch {
  const { minLevel, channel, correlation, range, from, to } = search;
  const text = typeof correlation === "string" ? correlation.trim() : "";
  return {
    ...(isLevel(minLevel) ? { minLevel } : {}),
    ...(typeof channel === "string" &&
    channel !== "" &&
    channel.length <= MAX_CHANNEL_LENGTH
      ? { channel }
      : {}),
    ...(text !== "" && text.length <= MAX_CORRELATION_LENGTH
      ? { correlation: text }
      : {}),
    ...timeSearch(range, from, to),
  };
}

/**
 * The time keys of an address: a valid range alone, else the valid ones
 * of from and to. An empty from without a valid to is an older address
 * for every day, which the quick range all now names.
 */
function timeSearch(
  range: unknown,
  from: unknown,
  to: unknown,
): Pick<LogSearch, "range" | "from" | "to"> {
  if (isQuickRange(range)) {
    return { range };
  }
  const validTo = isMoment(to) || isDay(to) ? { to } : {};
  if (from === "") {
    return "to" in validTo ? validTo : { range: "all" };
  }
  return {
    ...(isMoment(from) || isDay(from) ? { from } : {}),
    ...validTo,
  };
}

/**
 * The filter an address shows. Without time keys it shows the default
 * quick range; from or to make an exact range. A day of an older address
 * starts at local midnight; as a to it ends the range at the start of
 * the following day, because those addresses included their last day.
 */
export function logFilterValues(search: LogSearch): LogFilterValues {
  return {
    minLevel: search.minLevel ?? DEFAULT_LEVEL,
    channel: search.channel ?? "",
    correlation: search.correlation ?? "",
    time:
      search.range !== undefined
        ? { kind: "quick", range: search.range }
        : search.from === undefined && search.to === undefined
          ? { kind: "quick", range: DEFAULT_RANGE }
          : {
              kind: "exact",
              from: momentOf(search.from, 0),
              to: momentOf(search.to, 1),
            },
  };
}

/**
 * The address of a filter: only the keys that differ from the default,
 * so the default filter has a plain address. An exact range without
 * start and end shows every entry, as the quick range all does.
 */
export function logSearchOf(values: LogFilterValues): LogSearch {
  const time = values.time;
  return {
    ...(values.minLevel === DEFAULT_LEVEL ? {} : { minLevel: values.minLevel }),
    ...(values.channel === "" ? {} : { channel: values.channel }),
    ...(values.correlation === "" ? {} : { correlation: values.correlation }),
    ...(time.kind === "quick"
      ? time.range === DEFAULT_RANGE
        ? {}
        : { range: time.range }
      : time.from === null && time.to === null
        ? { range: "all" }
        : {
            ...(time.from === null ? {} : { from: time.from.toISOString() }),
            ...(time.to === null ? {} : { to: time.to.toISOString() }),
          }),
  };
}

/** Whether the filter shows its default time, the last seven days. */
export function isDefaultTime(time: TimeSelection): boolean {
  return time.kind === "quick" && time.range === DEFAULT_RANGE;
}

/**
 * Whether the times a filter shows move on with now: those of every
 * quick range but all.
 */
export function followsNow(time: TimeSelection): boolean {
  return time.kind === "quick" && time.range !== "all";
}

/**
 * The times a filter shows at the moment now. A quick range reaches back
 * from now and stays open at the end, so it includes entries written
 * after now; an exact range ignores now.
 */
export function timeWindow(time: TimeSelection, now: Date): TimeWindow {
  switch (time.kind) {
    case "exact":
      return { from: time.from, to: time.to };
    case "quick":
      return time.range === "all"
        ? { from: null, to: null }
        : {
            from: new Date(
              now.getTime() - QUICK_RANGE_MINUTES[time.range] * MINUTE_MS,
            ),
            to: null,
          };
  }
}

/**
 * The filter the API is asked with, for the times of window.
 */
export function activityLogFilter(
  values: LogFilterValues,
  window: TimeWindow,
): ActivityLogFilter {
  return {
    minLevel: values.minLevel,
    channel: values.channel === "" ? null : values.channel,
    from: window.from,
    to: window.to,
    correlation: values.correlation === "" ? null : values.correlation,
  };
}

/** The correlation text the filter keeps of a typed one. */
export function correlationOf(text: string): string {
  return text.trim().slice(0, MAX_CORRELATION_LENGTH);
}

/**
 * The moment of a valid from or to of an address: the moment itself, or
 * local midnight at the start of a day plus some days; null without one.
 */
function momentOf(value: string | undefined, plusDays: number): Date | null {
  if (value === undefined) {
    return null;
  }
  const match = DAY.exec(value);
  if (match === null) {
    return new Date(value);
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

function isQuickRange(value: unknown): value is QuickRange {
  return QUICK_RANGES.some((range) => range === value);
}

/** Whether a value is an RFC 3339 moment with its offset. */
function isMoment(value: unknown): value is string {
  return (
    typeof value === "string" &&
    MOMENT.test(value) &&
    !Number.isNaN(Date.parse(value))
  );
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
