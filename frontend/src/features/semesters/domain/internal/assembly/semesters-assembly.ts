import type { LegacyRpcClient } from "../../../../../core/network/public-api/legacy-clients";
import { createSemestersApiGateway } from "../../../data-access/semesters-api-gateway";
import type { SemestersGateway } from "../../ports/semesters-gateway";

/**
 * The module-private wiring of the Semesters feature (ADR 026).
 */
export type SemestersAssembly = {
  gateway(): SemestersGateway;
};

/**
 * Builds the internal objects of the Semesters feature once.
 */
export function createSemestersAssembly(
  rpc: LegacyRpcClient,
): SemestersAssembly {
  let gateway: SemestersGateway | null = null;
  return {
    gateway() {
      gateway ??= createSemestersApiGateway(rpc);
      return gateway;
    },
  };
}
