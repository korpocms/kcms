import type { LegacyFileClient } from "../../../../../core/network/public-api/legacy-clients";
import type { LegacyRpcClient } from "../../../../../core/network/public-api/legacy-clients";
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
  rpc: LegacyRpcClient,
  files: LegacyFileClient,
): ActivityAssembly {
  let gateway: ActivityGateway | null = null;
  return {
    gateway() {
      gateway ??= createActivityApiGateway(rpc, files);
      return gateway;
    },
  };
}
