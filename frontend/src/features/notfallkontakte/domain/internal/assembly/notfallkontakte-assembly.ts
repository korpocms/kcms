import type { RpcClient } from "../../../../../core/network/public-api/rpc-client";
import { createNotfallkontakteApiGateway } from "../../../data-access/notfallkontakte-api-gateway";
import type { NotfallkontakteGateway } from "../../ports/notfallkontakte-gateway";

/**
 * The module-private wiring of the Notfallkontakte feature (ADR 026).
 */
export type NotfallkontakteAssembly = {
  gateway(): NotfallkontakteGateway;
};

/**
 * Builds the internal objects of the Notfallkontakte feature once.
 */
export function createNotfallkontakteAssembly(
  rpc: RpcClient,
): NotfallkontakteAssembly {
  let gateway: NotfallkontakteGateway | null = null;
  return {
    gateway() {
      gateway ??= createNotfallkontakteApiGateway(rpc);
      return gateway;
    },
  };
}
