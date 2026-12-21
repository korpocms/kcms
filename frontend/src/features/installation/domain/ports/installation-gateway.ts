import type {
  AdministratorOutcome,
  ClaimOutcome,
  DatabaseConnection,
  DatabaseOutcome,
  FirstAdministrator,
  MigrationOutcome,
  SetupStatus,
} from "../model/setup";

/**
 * The setup operations of the API, which the data access layer
 * implements.
 */
export type InstallationGateway = {
  status(): Promise<SetupStatus>;
  claim(code: string): Promise<ClaimOutcome>;
  configureDatabase(connection: DatabaseConnection): Promise<DatabaseOutcome>;
  migrate(): Promise<MigrationOutcome>;
  createAdministrator(
    administrator: FirstAdministrator,
  ): Promise<AdministratorOutcome>;
};
