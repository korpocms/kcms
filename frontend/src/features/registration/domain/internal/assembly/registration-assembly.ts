import type { LegacyRpcClient } from "../../../../../core/network/public-api/legacy-clients";
import { createRegistrationApiGateway } from "../../../data-access/registration-api-gateway";
import { RegistrationService } from "../registration-service";

/**
 * The module-private wiring of the Registration feature (ADR 026).
 */
export type RegistrationAssembly = {
  registrationService(): RegistrationService;
};

/**
 * Builds the internal objects of the Registration feature from the core
 * abstractions the facade receives. Shared objects are created once.
 */
export function createRegistrationAssembly(
  rpc: LegacyRpcClient,
): RegistrationAssembly {
  let registrationService: RegistrationService | null = null;
  return {
    registrationService() {
      registrationService ??= new RegistrationService(
        createRegistrationApiGateway(rpc),
      );
      return registrationService;
    },
  };
}
