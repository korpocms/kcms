import type { RpcClient } from "../../../../../core/network/public-api/rpc-client";
import { createWebsiteApiGateway } from "../../../data-access/website-api-gateway";
import type { WebsiteGateway } from "../../ports/website-gateway";

/**
 * The module-private wiring of the Website feature (ADR 026).
 */
export type WebsiteAssembly = {
  gateway(): WebsiteGateway;
};

/**
 * Builds the internal objects of the Website feature once.
 */
export function createWebsiteAssembly(rpc: RpcClient): WebsiteAssembly {
  let gateway: WebsiteGateway | null = null;
  return {
    gateway() {
      gateway ??= createWebsiteApiGateway(rpc);
      return gateway;
    },
  };
}
