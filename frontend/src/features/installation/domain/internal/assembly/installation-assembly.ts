import type { LegacyRpcClient } from "../../../../../core/network/public-api/legacy-clients";
import { createInstallationApiGateway } from "../../../data-access/installation-api-gateway";
import { InstallationService } from "../installation-service";

/**
 * The module-private wiring of the Installation feature (ADR 026).
 */
export type InstallationAssembly = {
  installationService(): InstallationService;
};

/**
 * Builds the internal objects of the Installation feature from the core
 * abstractions the facade receives. Shared objects are created once.
 */
export function createInstallationAssembly(
  rpc: LegacyRpcClient,
): InstallationAssembly {
  let installationService: InstallationService | null = null;
  return {
    installationService() {
      installationService ??= new InstallationService(
        createInstallationApiGateway(rpc),
      );
      return installationService;
    },
  };
}
