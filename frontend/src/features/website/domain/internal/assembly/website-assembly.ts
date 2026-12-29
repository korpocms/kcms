import type { RpcClient } from "../../../../../core/network/public-api/rpc-client";
import { createWebsiteApiGateway } from "../../../data-access/website-api-gateway";
import { createSiteApiGateway } from "../../../data-access/site-api-gateway";
import type { SiteGateway } from "../../ports/site-gateway";
import type { WebsiteGateway } from "../../ports/website-gateway";

/**
 * The module-private wiring of the Website feature (ADR 026).
 */
export type WebsiteAssembly = {
  gateway(): WebsiteGateway;
  siteGateway(): SiteGateway;
};

/**
 * Builds the internal objects of the Website feature once.
 */
export function createWebsiteAssembly(rpc: RpcClient): WebsiteAssembly {
  let gateway: WebsiteGateway | null = null;
  let siteGateway: SiteGateway | null = null;
  return {
    gateway() {
      gateway ??= createWebsiteApiGateway(rpc);
      return gateway;
    },
    siteGateway() {
      siteGateway ??= createSiteApiGateway(rpc);
      return siteGateway;
    },
  };
}
