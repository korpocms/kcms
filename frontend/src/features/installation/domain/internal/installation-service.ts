import type { RequestResult } from "../../../../core/result/public-api/request-result";
import type {
  AdministratorOutcome,
  ClaimOutcome,
  DatabaseConnection,
  DatabaseOutcome,
  FirstAdministrator,
  MigrationOutcome,
  SetupStatus,
} from "../model/setup";
import type { InstallationGateway } from "../ports/installation-gateway";

/**
 * The steps of the setup. The server decides everything; the service only
 * prepares the input as the server compares it.
 */
export class InstallationService {
  constructor(private readonly gateway: InstallationGateway) {}

  status(signal: AbortSignal): Promise<RequestResult<SetupStatus>> {
    return this.gateway.status(signal);
  }

  /**
   * Claims the setup. Surrounding spaces are a copying slip; the server
   * ignores letter case, spaces, and dashes inside the code itself.
   */
  claim(code: string): Promise<ClaimOutcome> {
    return this.gateway.claim(code.trim());
  }

  /**
   * Connects the database. Surrounding spaces of the names are dropped;
   * the password is sent exactly as typed.
   */
  configureDatabase(connection: DatabaseConnection): Promise<DatabaseOutcome> {
    return this.gateway.configureDatabase({
      host: connection.host.trim(),
      port: connection.port,
      name: connection.name.trim(),
      user: connection.user.trim(),
      password: connection.password,
    });
  }

  migrate(): Promise<MigrationOutcome> {
    return this.gateway.migrate();
  }

  /**
   * Creates the first administrator. Surrounding spaces of the address
   * and the name are dropped; the password is sent exactly as typed.
   */
  createAdministrator(
    administrator: FirstAdministrator,
  ): Promise<AdministratorOutcome> {
    return this.gateway.createAdministrator({
      email: administrator.email.trim(),
      displayName: administrator.displayName.trim(),
      password: administrator.password,
    });
  }
}
