import type { LegacyRpcClient } from "../../../../../core/network/public-api/legacy-clients";
import { createPhotosApiGateway } from "../../../data-access/photos-api-gateway";
import type { PhotosGateway } from "../../ports/photos-gateway";

/**
 * The module-private wiring of the Photos feature (ADR 026).
 */
export type PhotosAssembly = {
  gateway(): PhotosGateway;
};

/**
 * Builds the internal objects of the Photos feature once.
 */
export function createPhotosAssembly(rpc: LegacyRpcClient): PhotosAssembly {
  let gateway: PhotosGateway | null = null;
  return {
    gateway() {
      gateway ??= createPhotosApiGateway(rpc);
      return gateway;
    },
  };
}
