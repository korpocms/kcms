import type { RequestResult } from "../../../../core/result/public-api/request-result";
import type {
  InstallOutcome,
  ModeSaveOutcome,
  UpdateMode,
  UpdateStanding,
  UpdatesCheckOutcome,
  UpdatesOverview,
} from "../model/updates";

/**
 * The Packages operations of the API, which the data access layer
 * implements.
 */
export type PackagesGateway = {
  updates(signal: AbortSignal): Promise<RequestResult<UpdatesOverview>>;
  standing(
    version: string,
    signal: AbortSignal,
  ): Promise<RequestResult<UpdateStanding>>;
  check(): Promise<UpdatesCheckOutcome>;
  install(updateId: string): Promise<InstallOutcome>;
  saveMode(mode: UpdateMode): Promise<ModeSaveOutcome>;
};
