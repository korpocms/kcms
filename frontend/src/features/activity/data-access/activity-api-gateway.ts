import type { LegacyFileClient } from "../../../core/network/public-api/legacy-clients";
import type { LegacyRpcClient } from "../../../core/network/public-api/legacy-clients";
import type {
  LogExportRecord,
  LogFilter,
  LogPageRecord,
} from "../domain/model/log";
import type { ActivityGateway } from "../domain/ports/activity-gateway";
import type { components, operations } from "./activity-api-types";

type Body<Operation extends keyof operations> =
  operations[Operation]["requestBody"]["content"]["application/json"];

/**
 * The ActivityGateway on the Activity operations of the API, and the
 * export below /content/activity/ (ADR 035).
 */
export function createActivityApiGateway(
  rpc: LegacyRpcClient,
  files: LegacyFileClient,
): ActivityGateway {
  return {
    async log(filter, before): Promise<LogPageRecord> {
      const body: Body<"v1/activity.log.list"> = {
        minLevel: filter.minLevel,
        channel: filter.channel,
        from: filter.from?.toISOString() ?? null,
        to: filter.to?.toISOString() ?? null,
        correlation: filter.correlation,
        before,
      };
      const page = await rpc.call<components["schemas"]["LogPage"]>(
        "v1/activity.log.list",
        body,
      );
      return {
        entries: page.entries.map((entry) => ({
          ...entry,
          time: new Date(entry.time),
          expiresAt: new Date(entry.expiresAt),
        })),
        next: page.next,
        namesUnavailable: page.namesUnavailable,
      };
    },
    async channels(): Promise<readonly string[]> {
      const body: Body<"v1/activity.log.channels"> = {};
      const result = await rpc.call<components["schemas"]["LogChannels"]>(
        "v1/activity.log.channels",
        body,
      );
      return result.channels;
    },
    async export(filter): Promise<LogExportRecord> {
      // Any kcms-log-….jsonl name will do; the server names the file.
      const file = await files.download(
        `/content/activity/kcms-log-export.jsonl?${exportQuery(filter)}`,
      );
      const cutOff = file.headers.get(CUT_OFF_HEADER);
      return {
        blob: file.blob,
        fileName: file.fileName,
        entries: countLines(await file.blob.text()),
        cutOffAt: cutOff === null ? null : new Date(cutOff),
      };
    },
  };
}

/** The header that names the oldest entry of an export a limit cut. */
const CUT_OFF_HEADER = "Kcms-Export-Cut-Off";

/** The query string of the export: only the filters that are set. */
function exportQuery(filter: LogFilter): string {
  const query = new URLSearchParams({ minLevel: filter.minLevel });
  if (filter.channel !== null) {
    query.set("channel", filter.channel);
  }
  if (filter.from !== null) {
    query.set("from", filter.from.toISOString());
  }
  if (filter.to !== null) {
    query.set("to", filter.to.toISOString());
  }
  if (filter.correlation !== null) {
    query.set("correlation", filter.correlation);
  }
  return query.toString();
}

/** The lines of JSON Lines text, each ending with a line break. */
function countLines(text: string): number {
  let lines = 0;
  for (
    let index = text.indexOf("\n");
    index !== -1;
    index = text.indexOf("\n", index + 1)
  ) {
    lines++;
  }
  return lines;
}
