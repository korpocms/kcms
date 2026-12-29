import type { RpcClient } from "../../../../../core/network/public-api/rpc-client";
import { createPagesApiGateway } from "../../../data-access/pages-api-gateway";
import type { PagesGateway } from "../../ports/pages-gateway";

/**
 * The module-private wiring of the Pages feature (ADR 026).
 */
export type PagesAssembly = {
  gateway(): PagesGateway;
};

/**
 * Builds the internal objects of the Pages feature once.
 */
export function createPagesAssembly(rpc: RpcClient): PagesAssembly {
  let gateway: PagesGateway | null = null;
  return {
    gateway() {
      gateway ??= createPagesApiGateway(rpc);
      return gateway;
    },
  };
}
