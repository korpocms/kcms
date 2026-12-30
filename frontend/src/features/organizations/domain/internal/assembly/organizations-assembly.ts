import type { RpcClient } from "../../../../../core/network/public-api/rpc-client";
import { createOrganizationsApiGateway } from "../../../data-access/organizations-api-gateway";
import type { OrganizationsGateway } from "../../ports/organizations-gateway";

/**
 * The module-private wiring of the Organizations feature (ADR 026).
 */
export type OrganizationsAssembly = {
  gateway(): OrganizationsGateway;
};

/**
 * Builds the internal objects of the Organizations feature once.
 */
export function createOrganizationsAssembly(
  rpc: RpcClient,
): OrganizationsAssembly {
  let gateway: OrganizationsGateway | null = null;
  return {
    gateway() {
      gateway ??= createOrganizationsApiGateway(rpc);
      return gateway;
    },
  };
}
