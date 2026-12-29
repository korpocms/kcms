import type { RequestResult } from "../../../../core/result/public-api/request-result";
import type { LogExportRecord, LogFilter, LogPageRecord } from "../model/log";

/**
 * The Activity operations of the API and the export of the log, which
 * the data access layer implements.
 */
export type ActivityGateway = {
  log(
    filter: LogFilter,
    before: number | null,
    signal: AbortSignal,
  ): Promise<RequestResult<LogPageRecord>>;
  channels(signal: AbortSignal): Promise<RequestResult<readonly string[]>>;
  export(filter: LogFilter): Promise<RequestResult<LogExportRecord>>;
};
