import type { RequestResult } from "../../../../core/result/public-api/request-result";
import type { AccountChangeOutcome, AccountDirectory } from "../model/accounts";
import type {
  Device,
  DeviceCreationOutcome,
  DeviceRevocationOutcome,
} from "../model/devices";
import type {
  GroupPermissions,
  GroupPermissionsChangeOutcome,
} from "../model/group-permissions";
import type {
  InvitationOutcome,
  LinkCheck,
  LinkDelivery,
  LinkIssueOutcome,
  LinkUseOutcome,
  ResetRequestOutcome,
} from "../model/password-links";
import type { LoginOutcome, Session } from "../model/session";
import type { AccessGateway } from "../ports/access-gateway";

/**
 * Login, logout, and the current session. The server decides everything;
 * the service only prepares the input as the server compares it.
 */
export class AccessService {
  constructor(private readonly gateway: AccessGateway) {}

  session(signal: AbortSignal): Promise<RequestResult<Session>> {
    return this.gateway.session(signal);
  }

  /**
   * Logs in. Surrounding spaces of the address are dropped, as they are
   * a typing slip; the password is sent exactly as typed.
   */
  login(email: string, password: string): Promise<LoginOutcome> {
    return this.gateway.login(email.trim(), password);
  }

  logout(): Promise<RequestResult<unknown>> {
    return this.gateway.logout();
  }

  users(signal: AbortSignal): Promise<RequestResult<AccountDirectory>> {
    return this.gateway.users(signal);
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

  issuePasswordLink(
    id: string,
    delivery: LinkDelivery,
  ): Promise<LinkIssueOutcome> {
    return this.gateway.issuePasswordLink(id, delivery);
  }

  sendInvitation(id: string): Promise<InvitationOutcome> {
    return this.gateway.sendInvitation(id);
  }

  /**
   * Asks for a reset link. Surrounding spaces of the address are dropped,
   * as for the login.
   */
  requestPasswordReset(email: string): Promise<ResetRequestOutcome> {
    return this.gateway.requestPasswordReset(email.trim());
  }

  inspectPasswordLink(
    token: string,
    signal: AbortSignal,
  ): Promise<RequestResult<LinkCheck>> {
    return this.gateway.inspectPasswordLink(token, signal);
  }

  /** Sets the password exactly as typed. */
  setPasswordWithLink(
    token: string,
    password: string,
  ): Promise<LinkUseOutcome> {
    return this.gateway.setPasswordWithLink(token, password);
  }

  devices(signal: AbortSignal): Promise<RequestResult<readonly Device[]>> {
    return this.gateway.devices(signal);
  }

  createDevice(name: string): Promise<DeviceCreationOutcome> {
    return this.gateway.createDevice(name);
  }

  revokeDevice(id: string): Promise<DeviceRevocationOutcome> {
    return this.gateway.revokeDevice(id);
  }

  groupPermissions(
    group: string,
    signal: AbortSignal,
  ): Promise<RequestResult<GroupPermissions>> {
    return this.gateway.groupPermissions(group, signal);
  }

  setGroupPermissions(
    group: string,
    permissions: readonly string[],
  ): Promise<GroupPermissionsChangeOutcome> {
    return this.gateway.setGroupPermissions(group, permissions);
  }
}
