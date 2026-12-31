import type { RpcClient } from "../../../../../core/network/public-api/rpc-client";
import { createPackagesApiGateway } from "../../../data-access/packages-api-gateway";
import type { PackagesGateway } from "../../ports/packages-gateway";

/**
 * The module-private wiring of the Packages feature (ADR 026).
 */
export type PackagesAssembly = {
  gateway(): PackagesGateway;
};

/**
 * Builds the internal objects of the Packages feature once.
 */
export function createPackagesAssembly(rpc: RpcClient): PackagesAssembly {
  let gateway: PackagesGateway | null = null;
  return {
    gateway() {
      gateway ??= createPackagesApiGateway(rpc);
      return gateway;
    },
  };
}
