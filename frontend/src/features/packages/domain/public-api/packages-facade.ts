import type { RpcClient } from "../../../../core/network/public-api/rpc-client";
import type { RequestResult } from "../../../../core/result/public-api/request-result";
import { createPackagesAssembly } from "../internal/assembly/packages-assembly";
import {
  DEVELOPMENT_VERSION,
  type Update,
  type UpdateFailure,
  type UpdateMode,
  type UpdateProgress,
  type UpdateStep,
  type UpdatesOverview,
} from "../model/updates";

export type {
  Update,
  UpdateFailure,
  UpdateMode,
  UpdateProgress,
  UpdateStep,
  UpdatesOverview,
};
export { DEVELOPMENT_VERSION };

/**
 * The Packages feature for the rest of the frontend: the state of the
 * updates of KCMS (PRD 003), which needs packages.updates.manage. A plain
 * object; app/composition creates it and passes it to the feature's
 * screen through PackagesFacadeProvider.
 */
export type PackagesFacade = {
  /** The state of the updates, until signal cancels it. */
  updates(signal: AbortSignal): Promise<RequestResult<UpdatesOverview>>;
};

/**
 * Creates the facade on the API client of the installation.
 */
export function createPackagesFacade(rpc: RpcClient): PackagesFacade {
  const assembly = createPackagesAssembly(rpc);
  return {
    updates: (signal) => assembly.gateway().updates(signal),
  };
}
