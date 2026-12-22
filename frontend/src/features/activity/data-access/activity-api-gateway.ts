import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type { LogPageRecord } from "../domain/model/log";
import type { ActivityGateway } from "../domain/ports/activity-gateway";
import type { components, operations } from "./activity-api-types";

type Body<Operation extends keyof operations> =
  operations[Operation]["requestBody"]["content"]["application/json"];

/**
 * The ActivityGateway on the Activity operations of the API.
 */
export function createActivityApiGateway(rpc: RpcClient): ActivityGateway {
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
  };
}
