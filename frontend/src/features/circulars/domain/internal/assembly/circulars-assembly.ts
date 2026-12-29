import type { LegacyRpcClient } from "../../../../../core/network/public-api/legacy-clients";
import { createCircularsApiGateway } from "../../../data-access/circulars-api-gateway";
import type { CircularsGateway } from "../../ports/circulars-gateway";

/**
 * The module-private wiring of the Circulars feature (ADR 026).
 */
export type CircularsAssembly = {
  gateway(): CircularsGateway;
};

/**
 * Builds the internal objects of the Circulars feature once.
 */
export function createCircularsAssembly(
  rpc: LegacyRpcClient,
): CircularsAssembly {
  let gateway: CircularsGateway | null = null;
  return {
    gateway() {
      gateway ??= createCircularsApiGateway(rpc);
      return gateway;
    },
  };
}
