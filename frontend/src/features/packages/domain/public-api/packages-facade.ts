import type { RpcClient } from "../../../../core/network/public-api/rpc-client";
import type { RequestResult } from "../../../../core/result/public-api/request-result";
import { createPackagesAssembly } from "../internal/assembly/packages-assembly";
import {
  DEVELOPMENT_VERSION,
  type InstallOutcome,
  type ModeSaveOutcome,
  type Update,
  type UpdateFailure,
  type UpdateMode,
  type UpdateProgress,
  type UpdateStanding,
  type UpdateStep,
  type UpdatesCheckOutcome,
  type UpdatesOverview,
} from "../model/updates";

export type {
  InstallOutcome,
  ModeSaveOutcome,
  Update,
  UpdateFailure,
  UpdateMode,
  UpdateProgress,
  UpdateStanding,
  UpdateStep,
  UpdatesCheckOutcome,
  UpdatesOverview,
};
export { DEVELOPMENT_VERSION };

/**
 * The Packages feature for the rest of the frontend: the state of the
 * updates of KCMS, looking for them, installing one, and choosing whether
 * they start by themselves (PRD 003), which needs packages.updates.manage.
 * A plain object; app/composition creates it and passes it to the
 * feature's screen through PackagesFacadeProvider.
 */
export type PackagesFacade = {
  /** The state of the updates, until signal cancels it. */
  updates(signal: AbortSignal): Promise<RequestResult<UpdatesOverview>>;
  /**
   * Where the installation of version stands right now. A pause for the
   * update is a failure like any other: 503 with retryAfterSeconds.
   */
  standing(
    version: string,
    signal: AbortSignal,
  ): Promise<RequestResult<UpdateStanding>>;
  /** Looks for updates now. */
  check(): Promise<UpdatesCheckOutcome>;
  /** Starts the update, also after failed attempts. */
  install(updateId: string): Promise<InstallOutcome>;
  /**
   * Chooses whether found updates start by themselves. In automatic mode
   * one that waits then starts, unless KCMS gave up on it.
   */
  saveMode(mode: UpdateMode): Promise<ModeSaveOutcome>;
};

/**
 * Creates the facade on the API client of the installation.
 */
export function createPackagesFacade(rpc: RpcClient): PackagesFacade {
  const assembly = createPackagesAssembly(rpc);
  return {
    updates: (signal) => assembly.gateway().updates(signal),
    standing: (version, signal) => assembly.gateway().standing(version, signal),
    check: () => assembly.gateway().check(),
    install: (updateId) => assembly.gateway().install(updateId),
    saveMode: (mode) => assembly.gateway().saveMode(mode),
  };
}
