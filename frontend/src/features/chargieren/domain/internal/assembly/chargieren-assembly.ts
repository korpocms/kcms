import type { RpcClient } from "../../../../../core/network/public-api/rpc-client";
import { createChargierenApiGateway } from "../../../data-access/chargieren-api-gateway";
import type { ChargierenGateway } from "../../ports/chargieren-gateway";

/**
 * The module-private wiring of the Chargieren feature (ADR 026).
 */
export type ChargierenAssembly = {
  gateway(): ChargierenGateway;
};

/**
 * Builds the internal objects of the Chargieren feature once.
 */
export function createChargierenAssembly(rpc: RpcClient): ChargierenAssembly {
  let gateway: ChargierenGateway | null = null;
  return {
    gateway() {
      gateway ??= createChargierenApiGateway(rpc);
      return gateway;
    },
  };
}
