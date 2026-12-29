import type { LegacyFileClient } from "../../../../core/network/public-api/legacy-clients";
import type { LegacyRpcClient } from "../../../../core/network/public-api/legacy-clients";
import { createActivityAssembly } from "../internal/assembly/activity-assembly";
import type {
  LogExportRecord,
  LogFilter,
  LogLevel,
  LogPageRecord,
  LogRecord,
} from "../model/log";

/**
 * Which technical log entries to list. Null filters match every entry.
 */
export type ActivityLogFilter = LogFilter;

/**
 * The PSR-3 level of a log entry, from the most to the least severe.
 */
export type ActivityLogLevel = LogLevel;

/**
 * A technical log entry (ADR 035).
 */
export type ActivityLogEntry = LogRecord;

/**
 * A page of technical log entries, newest first.
 */
export type ActivityLogPage = LogPageRecord;

/**
 * An export of the technical log as a JSON Lines file (ADR 035).
 */
export type ActivityLogExport = LogExportRecord;

/**
 * The Activity feature for the rest of the frontend: the log of ADR 035.
 * A plain object; app/composition creates it and passes it to the
 * feature's screens through ActivityFacadeProvider.
 */
export type ActivityFacade = {
  /**
   * A page of the technical log, newest first, at most 50 entries; the
   * next page starts before next of this one. Needs activity.log.read.
   */
  log(
    filter: ActivityLogFilter,
    before: number | null,
  ): Promise<ActivityLogPage>;
  /**
   * The channels of the stored entries, each once, sorted: the choices
   * of the channel filter. Needs activity.log.read.
   */
  channels(): Promise<readonly string[]>;
  /**
   * The entries the filter matches as a JSON Lines file, newest first:
   * at most 10,000 entries and 20 MB, users by ID only. cutOffAt names
   * the oldest entry in the file when a limit left out older ones.
   * Needs activity.log.read.
   */
  export(filter: ActivityLogFilter): Promise<ActivityLogExport>;
};

/**
 * Creates the facade on the API and file clients of the installation.
 */
export function createActivityFacade(
  rpc: LegacyRpcClient,
  files: LegacyFileClient,
): ActivityFacade {
  const assembly = createActivityAssembly(rpc, files);
  return {
    log: (filter, before) => assembly.gateway().log(filter, before),
    channels: () => assembly.gateway().channels(),
    export: (filter) => assembly.gateway().export(filter),
  };
}
