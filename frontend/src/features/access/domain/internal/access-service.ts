import type { Account, AccountChangeOutcome } from "../model/accounts";
import type {
  GroupPermissions,
  GroupPermissionsChangeOutcome,
} from "../model/group-permissions";
import type { LoginOutcome, Session } from "../model/session";
import type { AccessGateway } from "../ports/access-gateway";

/**
 * Login, logout, and the current session. The server decides everything;
 * the service only prepares the input as the server compares it.
 */
export class AccessService {
  constructor(private readonly gateway: AccessGateway) {}

  session(): Promise<Session> {
    return this.gateway.session();
  }

  /**
   * Logs in. Surrounding spaces of the address are dropped, as they are
   * a typing slip; the password is sent exactly as typed.
   */
  login(email: string, password: string): Promise<LoginOutcome> {
    return this.gateway.login(email.trim(), password);
  }

  logout(): Promise<void> {
    return this.gateway.logout();
  }

  users(): Promise<readonly Account[]> {
    return this.gateway.users();
  }

  setAdministrator(
    id: string,
    administrator: boolean,
  ): Promise<AccountChangeOutcome> {
    return this.gateway.setAdministrator(id, administrator);
  }

  setBlocked(id: string, blocked: boolean): Promise<AccountChangeOutcome> {
    return this.gateway.setBlocked(id, blocked);
  }

  groupPermissions(group: string): Promise<GroupPermissions> {
    return this.gateway.groupPermissions(group);
  }

  setGroupPermissions(
    group: string,
    permissions: readonly string[],
  ): Promise<GroupPermissionsChangeOutcome> {
    return this.gateway.setGroupPermissions(group, permissions);
  }
}
