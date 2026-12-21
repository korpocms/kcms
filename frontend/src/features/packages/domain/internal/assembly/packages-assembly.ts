import type { RpcClient } from "../../../../../core/network/public-api/rpc-client";
import { createPackagesApiGateway } from "../../../data-access/packages-api-gateway";
import { PackagesService } from "../packages-service";

/**
 * The module-private wiring of the Packages feature (ADR 026).
 */
export type PackagesAssembly = {
  packagesService(): PackagesService;
};

/**
 * Builds the internal objects of the Packages feature from the core
 * abstractions the facade receives. Shared objects are created once.
 */
export function createPackagesAssembly(rpc: RpcClient): PackagesAssembly {
  let packagesService: PackagesService | null = null;
  return {
    packagesService() {
      packagesService ??= new PackagesService(createPackagesApiGateway(rpc));
      return packagesService;
    },
  };
}
