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
  /** The values of the entry as a JSON object, indented by two spaces. */
  readonly context: string;
  /** The event code of an activity entry, or null. */
  readonly event: string | null;
  /** The parameters of an activity entry as JSON like context, or null. */
  readonly params: string | null;
  /** The person who caused the entry, or null for the system. */
  readonly actor: LogActorRecord | null;
  readonly correlation: string;
  readonly expiresAt: Date;
};

/**
 * The user who caused a log entry.
 */
export type LogActorRecord = {
  readonly id: string;
  /**
   * The display name, or null if the user was deleted or the names of
   * the page could not be read.
   */
  readonly name: string | null;
};

/**
 * A page of technical log entries, newest first.
 */
export type LogPageRecord = {
  readonly entries: readonly LogRecord[];
  /** Where the next, older page starts, or null if there is none. */
  readonly next: number | null;
  /** Whether the names of the users could not be read, so no actor has one. */
  readonly namesUnavailable: boolean;
};

/**
 * An export of the technical log as a JSON Lines file (ADR 035).
 */
export type LogExportRecord = {
  readonly blob: Blob;
  /** The name the server gave the file, such as kcms-log-20261215-20261221.jsonl. */
  readonly fileName: string;
  /** How many entries the file holds, one per line. */
  readonly entries: number;
  /**
   * The time of the oldest entry in the file if a limit left out older
   * entries that match the filter, otherwise null.
   */
  readonly cutOffAt: Date | null;
};
