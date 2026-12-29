import type { LegacyRpcClient } from "../../../../../core/network/public-api/legacy-clients";
import { createMembersApiGateway } from "../../../data-access/members-api-gateway";
import type { MembersGateway } from "../../ports/members-gateway";

/**
 * The module-private wiring of the Members feature (ADR 026).
 */
export type MembersAssembly = {
  gateway(): MembersGateway;
};

/**
 * Builds the internal objects of the Members feature once.
 */
export function createMembersAssembly(rpc: LegacyRpcClient): MembersAssembly {
  let gateway: MembersGateway | null = null;
  return {
    gateway() {
      gateway ??= createMembersApiGateway(rpc);
      return gateway;
    },
  };
}
