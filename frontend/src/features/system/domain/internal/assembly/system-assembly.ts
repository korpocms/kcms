import type { LegacyRpcClient } from "../../../../../core/network/public-api/legacy-clients";
import { createSystemApiGateway } from "../../../data-access/system-api-gateway";
import type { SystemGateway } from "../../ports/system-gateway";

/**
 * The module-private wiring of the System feature (ADR 026).
 */
export type SystemAssembly = {
  gateway(): SystemGateway;
};

/**
 * Builds the internal objects of the System feature once.
 */
export function createSystemAssembly(rpc: LegacyRpcClient): SystemAssembly {
  let gateway: SystemGateway | null = null;
  return {
    gateway() {
      gateway ??= createSystemApiGateway(rpc);
      return gateway;
    },
  };
}
