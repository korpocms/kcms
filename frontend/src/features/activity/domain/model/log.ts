/**
 * The PSR-3 level of a log entry, from the most to the least severe.
 */
export type LogLevel =
  | "emergency"
  | "alert"
  | "critical"
  | "error"
  | "warning"
  | "notice"
  | "info"
  | "debug";

/**
 * Which technical log entries to list. Null filters match every entry.
 */
export type LogFilter = {
  /** The least severe level to include. */
  readonly minLevel: LogLevel;
  readonly channel: string | null;
  /** The earliest time to include. */
  readonly from: Date | null;
  /** The first time no longer included. */
  readonly to: Date | null;
  /** Only entries of the request or job with this correlation ID. */
  readonly correlation: string | null;
};

/**
 * A technical log entry (ADR 035).
 */
export type LogRecord = {
  readonly id: number;
  readonly time: Date;
  readonly level: LogLevel;
  /** The writer, such as a core module, a feature, or plugin:<id>. */
  readonly channel: string;
  /** Fixed English text without values. */
  readonly message: string;
  /** The event code of an activity entry, or null. */
  readonly event: string | null;
  /** The user ID of the person who caused the entry, or null. */
  readonly actor: string | null;
  readonly correlation: string;
  readonly expiresAt: Date;
};

/**
 * A page of technical log entries, newest first.
 */
export type LogPageRecord = {
  readonly entries: readonly LogRecord[];
  /** Where the next, older page starts, or null if there is none. */
  readonly next: number | null;
};
