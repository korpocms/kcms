import type { LegacyRpcClient } from "../../../../../core/network/public-api/legacy-clients";
import { createOmnisearchApiGateway } from "../../../data-access/omnisearch-api-gateway";
import type { OmnisearchGateway } from "../../ports/omnisearch-gateway";

/**
 * The module-private wiring of the Omnisearch feature (ADR 026).
 */
export type OmnisearchAssembly = {
  gateway(): OmnisearchGateway;
};

/**
 * Builds the internal objects of the Omnisearch feature once.
 */
export function createOmnisearchAssembly(
  rpc: LegacyRpcClient,
): OmnisearchAssembly {
  let gateway: OmnisearchGateway | null = null;
  return {
    gateway() {
      gateway ??= createOmnisearchApiGateway(rpc);
      return gateway;
    },
  };
}
