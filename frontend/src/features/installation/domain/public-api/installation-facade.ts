import type { RpcClient } from "../../../../core/network/public-api/rpc-client";
import type { RequestResult } from "../../../../core/result/public-api/request-result";
import { createInstallationAssembly } from "../internal/assembly/installation-assembly";
import type { SetupStatus } from "../model/setup";
import type {
  AdministratorAccount,
  AdministratorResult,
  ClaimResult,
  DatabaseResult,
  DatabaseSettings,
  InstallationStatus,
  MigrationResult,
} from "./installation-setup";

/**
 * The Installation feature for the rest of the frontend: the state of the
 * setup and its steps (ADR 025). A plain object; app/composition creates
 * it and passes it to the feature's screens through
 * InstallationFacadeProvider.
 */
export type InstallationFacade = {
  /** The state of the setup as this browser sees it, until signal cancels it. */
  status(signal: AbortSignal): Promise<RequestResult<InstallationStatus>>;
  /** Claims the setup with the code from kcms-setup-code.php. */
  claim(code: string): Promise<ClaimResult>;
  /** Tests the connection and, if it works, stores it. */
  configureDatabase(settings: DatabaseSettings): Promise<DatabaseResult>;
  /** Runs the core migrations on the stored database. */
  migrate(): Promise<MigrationResult>;
  /** Creates the first administrator, which finishes the setup. */
  createAdministrator(
    account: AdministratorAccount,
  ): Promise<AdministratorResult>;
};

/**
 * Creates the facade on the API client of the installation.
 */
export function createInstallationFacade(rpc: RpcClient): InstallationFacade {
  const assembly = createInstallationAssembly(rpc);
  const service = () => assembly.installationService();
  return {
    async status(signal) {
      const result = await service().status(signal);
      return result.kind === "success"
        ? { kind: "success", data: externalStatus(result.data) }
        : result;
    },
    async claim(code) {
      const outcome = await service().claim(code);
      return outcome.kind === "claimed"
        ? { kind: "claimed", status: externalStatus(outcome.status) }
        : outcome;
    },
    async configureDatabase(settings) {
      const outcome = await service().configureDatabase(settings);
      return outcome.kind === "configured"
        ? { kind: "configured", status: externalStatus(outcome.status) }
        : outcome;
    },
    async migrate() {
      const outcome = await service().migrate();
      return outcome.kind === "migrated"
        ? { kind: "migrated", status: externalStatus(outcome.status) }
        : outcome;
    },
    async createAdministrator(account) {
      const outcome = await service().createAdministrator(account);
      return outcome.kind === "created"
        ? { kind: "created", status: externalStatus(outcome.status) }
        : outcome;
    },
  };
}

function externalStatus(status: SetupStatus): InstallationStatus {
  return {
    step: status.step,
    suggestedDatabase:
      status.suggestedDatabase === null
        ? null
        : {
            host: status.suggestedDatabase.host,
            port: status.suggestedDatabase.port,
            name: status.suggestedDatabase.name,
            user: status.suggestedDatabase.user,
          },
  };
}
