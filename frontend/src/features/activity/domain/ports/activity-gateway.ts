import type { LogExportRecord, LogFilter, LogPageRecord } from "../model/log";

/**
 * The Activity operations of the API and the export of the log, which
 * the data access layer implements.
 */
export type ActivityGateway = {
  log(filter: LogFilter, before: number | null): Promise<LogPageRecord>;
  channels(): Promise<readonly string[]>;
  export(filter: LogFilter): Promise<LogExportRecord>;
};
