import type { FileClient } from "../../../../../core/network/public-api/file-client";
import type { RpcClient } from "../../../../../core/network/public-api/rpc-client";
import { createActivityApiGateway } from "../../../data-access/activity-api-gateway";
import type { ActivityGateway } from "../../ports/activity-gateway";

/**
 * The module-private wiring of the Activity feature (ADR 026).
 */
export type ActivityAssembly = {
  gateway(): ActivityGateway;
};

/**
 * Builds the internal objects of the Activity feature once.
 */
export function createActivityAssembly(
  rpc: RpcClient,
  files: FileClient,
): ActivityAssembly {
  let gateway: ActivityGateway | null = null;
  return {
    gateway() {
      gateway ??= createActivityApiGateway(rpc, files);
      return gateway;
    },
  };
}
