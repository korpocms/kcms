import type { LegacyRpcClient } from "../../../../../core/network/public-api/legacy-clients";
import { createAssociationApiGateway } from "../../../data-access/association-api-gateway";
import type { AssociationGateway } from "../../ports/association-gateway";

/**
 * The module-private wiring of the Association feature (ADR 026).
 */
export type AssociationAssembly = {
  gateway(): AssociationGateway;
};

/**
 * Builds the internal objects of the Association feature once.
 */
export function createAssociationAssembly(
  rpc: LegacyRpcClient,
): AssociationAssembly {
  let gateway: AssociationGateway | null = null;
  return {
    gateway() {
      gateway ??= createAssociationApiGateway(rpc);
      return gateway;
    },
  };
}
