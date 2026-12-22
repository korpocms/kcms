import type { LogFilter, LogPageRecord } from "../model/log";

/**
 * The Activity operations of the API, which the data access layer
 * implements.
 */
export type ActivityGateway = {
  log(filter: LogFilter, before: number | null): Promise<LogPageRecord>;
  channels(): Promise<readonly string[]>;
};
