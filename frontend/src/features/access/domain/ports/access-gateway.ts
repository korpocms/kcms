import type { Account, AccountChangeOutcome } from "../model/accounts";
import type {
  GroupPermissions,
  GroupPermissionsChangeOutcome,
} from "../model/group-permissions";
import type {
  LinkCheck,
  LinkDelivery,
  LinkIssueOutcome,
  LinkUseOutcome,
} from "../model/password-links";
import type { LoginOutcome, Session } from "../model/session";

/**
 * The session operations of the API, which the data access layer
 * implements.
 */
export type AccessGateway = {
  session(): Promise<Session>;
  login(email: string, password: string): Promise<LoginOutcome>;
  logout(): Promise<void>;
  users(): Promise<readonly Account[]>;
  setAdministrator(
    id: string,
    administrator: boolean,
  ): Promise<AccountChangeOutcome>;
  setBlocked(id: string, blocked: boolean): Promise<AccountChangeOutcome>;
  issuePasswordLink(
    id: string,
    delivery: LinkDelivery,
  ): Promise<LinkIssueOutcome>;
  inspectPasswordLink(token: string): Promise<LinkCheck>;
  setPasswordWithLink(token: string, password: string): Promise<LinkUseOutcome>;
  groupPermissions(group: string): Promise<GroupPermissions>;
  setGroupPermissions(
    group: string,
    permissions: readonly string[],
  ): Promise<GroupPermissionsChangeOutcome>;
};
