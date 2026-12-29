import type { LegacyRpcClient } from "../../../../../core/network/public-api/legacy-clients";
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
export function createBierfamilieAssembly(
  rpc: LegacyRpcClient,
): BierfamilieAssembly {
  let gateway: BierfamilieGateway | null = null;
  return {
    gateway() {
      gateway ??= createBierfamilieApiGateway(rpc);
      return gateway;
    },
  };
}
