import type { RpcClient } from "../../../../../core/network/public-api/rpc-client";
import { createAffiliationsApiGateway } from "../../../data-access/affiliations-api-gateway";
import type { AffiliationsGateway } from "../../ports/affiliations-gateway";

/**
 * The module-private wiring of the Affiliations feature (ADR 026).
 */
export type AffiliationsAssembly = {
  gateway(): AffiliationsGateway;
};

/**
 * Builds the internal objects of the Affiliations feature once.
 */
export function createAffiliationsAssembly(
  rpc: RpcClient,
): AffiliationsAssembly {
  let gateway: AffiliationsGateway | null = null;
  return {
    gateway() {
      gateway ??= createAffiliationsApiGateway(rpc);
      return gateway;
    },
  };
}
