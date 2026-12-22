import type { RpcClient } from "../../../../../core/network/public-api/rpc-client";
import { createBierfamilieApiGateway } from "../../../data-access/bierfamilie-api-gateway";
import type { BierfamilieGateway } from "../../ports/bierfamilie-gateway";

/**
 * The module-private wiring of the Bierfamilie feature (ADR 026).
 */
export type BierfamilieAssembly = {
  gateway(): BierfamilieGateway;
};

/**
 * Builds the internal objects of the Bierfamilie feature once.
 */
export function createBierfamilieAssembly(rpc: RpcClient): BierfamilieAssembly {
  let gateway: BierfamilieGateway | null = null;
  return {
    gateway() {
      gateway ??= createBierfamilieApiGateway(rpc);
      return gateway;
    },
  };
}
