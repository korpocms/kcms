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

/**
 * The session operations of the API, which the data access layer
 * implements.
 */
export type AccessGateway = {
  session(signal: AbortSignal): Promise<RequestResult<Session>>;
  login(email: string, password: string): Promise<LoginOutcome>;
  logout(): Promise<RequestResult<unknown>>;
  users(signal: AbortSignal): Promise<RequestResult<AccountDirectory>>;
  setAdministrator(
    id: string,
    administrator: boolean,
  ): Promise<AccountChangeOutcome>;
  setBlocked(id: string, blocked: boolean): Promise<AccountChangeOutcome>;
  issuePasswordLink(
    id: string,
    delivery: LinkDelivery,
  ): Promise<LinkIssueOutcome>;
  sendInvitation(id: string): Promise<InvitationOutcome>;
  requestPasswordReset(email: string): Promise<ResetRequestOutcome>;
  inspectPasswordLink(
    token: string,
    signal: AbortSignal,
  ): Promise<RequestResult<LinkCheck>>;
  setPasswordWithLink(token: string, password: string): Promise<LinkUseOutcome>;
  devices(signal: AbortSignal): Promise<RequestResult<readonly Device[]>>;
  createDevice(name: string): Promise<DeviceCreationOutcome>;
  revokeDevice(id: string): Promise<DeviceRevocationOutcome>;
  groupPermissions(
    group: string,
    signal: AbortSignal,
  ): Promise<RequestResult<GroupPermissions>>;
  setGroupPermissions(
    group: string,
    permissions: readonly string[],
  ): Promise<GroupPermissionsChangeOutcome>;
};
