import type { RpcClient } from "../../../../../core/network/public-api/rpc-client";
import { createDistributionListsApiGateway } from "../../../data-access/distribution-lists-api-gateway";
import type { DistributionListsGateway } from "../../ports/distribution-lists-gateway";

/**
 * The module-private wiring of the DistributionLists feature (ADR 026).
 */
export type DistributionListsAssembly = {
  gateway(): DistributionListsGateway;
};

/**
 * Builds the internal objects of the DistributionLists feature once.
 */
export function createDistributionListsAssembly(
  rpc: RpcClient,
): DistributionListsAssembly {
  let gateway: DistributionListsGateway | null = null;
  return {
    gateway() {
      gateway ??= createDistributionListsApiGateway(rpc);
      return gateway;
    },
  };
}
