import type { LegacyRpcClient } from "../../../../../core/network/public-api/legacy-clients";
import { createKartellverbandApiGateway } from "../../../data-access/kartellverband-api-gateway";
import type { KartellverbandGateway } from "../../ports/kartellverband-gateway";

/**
 * The module-private wiring of the Kartellverband feature (ADR 026).
 */
export type KartellverbandAssembly = {
  gateway(): KartellverbandGateway;
};

/**
 * Builds the internal objects of the Kartellverband feature once.
 */
export function createKartellverbandAssembly(
  rpc: LegacyRpcClient,
): KartellverbandAssembly {
  let gateway: KartellverbandGateway | null = null;
  return {
    gateway() {
      gateway ??= createKartellverbandApiGateway(rpc);
      return gateway;
    },
  };
}
