import type { LegacyRpcClient } from "../../../../../core/network/public-api/legacy-clients";
import { createAccessApiGateway } from "../../../data-access/access-api-gateway";
import { AccessService } from "../access-service";

/**
 * The module-private wiring of the Access feature (ADR 026).
 */
export type AccessAssembly = {
  accessService(): AccessService;
};

/**
 * Builds the internal objects of the Access feature from the core
 * abstractions the facade receives. Shared objects are created once.
 */
export function createAccessAssembly(rpc: LegacyRpcClient): AccessAssembly {
  let accessService: AccessService | null = null;
  return {
    accessService() {
      accessService ??= new AccessService(createAccessApiGateway(rpc));
      return accessService;
    },
  };
}
