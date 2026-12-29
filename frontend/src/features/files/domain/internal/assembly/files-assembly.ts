import type { LegacyRpcClient } from "../../../../../core/network/public-api/legacy-clients";
import { createFilesApiGateway } from "../../../data-access/files-api-gateway";
import type { FilesGateway } from "../../ports/files-gateway";

/**
 * The module-private wiring of the Files feature (ADR 026).
 */
export type FilesAssembly = {
  gateway(): FilesGateway;
};

/**
 * Builds the internal objects of the Files feature once.
 */
export function createFilesAssembly(rpc: LegacyRpcClient): FilesAssembly {
  let gateway: FilesGateway | null = null;
  return {
    gateway() {
      gateway ??= createFilesApiGateway(rpc);
      return gateway;
    },
  };
}
