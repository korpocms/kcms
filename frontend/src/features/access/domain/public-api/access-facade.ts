import type { RpcClient } from "../../../../core/network/public-api/rpc-client";
import { createAccessAssembly } from "../internal/assembly/access-assembly";
import type { LoginOutcome, Session } from "../model/session";
import type { AccessSession, LoginResult } from "./access-session";

/**
 * The Access feature for the rest of the frontend: the current session,
 * login, and logout (ADR 030). A plain object; app/composition creates it
 * and passes it to the feature's screens through AccessFacadeProvider.
 */
export type AccessFacade = {
  /** The current session; its user is null without a valid session. */
  session(): Promise<AccessSession>;
  /** Logs in with an e-mail address and a password. */
  login(email: string, password: string): Promise<LoginResult>;
  /** Ends the current session. It succeeds without a session as well. */
  logout(): Promise<void>;
  /** Every account; needs access.users.manage. */
  users(): Promise<readonly AccessAccount[]>;
  /** Grants or revokes administration of an account. */
  setAdministrator(
    id: string,
    administrator: boolean,
  ): Promise<AccountChangeResult>;
  /** Blocks or unblocks an account. */
  setBlocked(id: string, blocked: boolean): Promise<AccountChangeResult>;
  /** The permissions a group grants; needs access.groupPermissions.manage. */
  groupPermissions(group: string): Promise<AccessGroupPermissions>;
  /** Replaces the permissions a group grants. */
  setGroupPermissions(
    group: string,
    permissions: readonly string[],
  ): Promise<GroupPermissionsChangeResult>;
};

/**
 * The permissions a group, such as a status, grants its members, and every
 * permission it could grant, in catalog order.
 */
export type AccessGroupPermissions = {
  /** The reference in the form <feature>.<kind>:<id>. */
  readonly group: string;
  /** The names of the granted permissions, ordered by name. */
  readonly permissions: readonly string[];
  readonly catalog: readonly {
    readonly name: string;
    readonly label: string;
    readonly description: string;
    /** The feature or plugin that declares it, such as members. */
    readonly source: string;
    /** The names of the permissions that granting it includes. */
    readonly implies: readonly string[];
  }[];
};

/**
 * How a change of a group's permissions ended: done, or refused because
 * a permission can no longer be granted.
 */
export type GroupPermissionsChangeResult =
  | { readonly kind: "done"; readonly permissions: AccessGroupPermissions }
  | { readonly kind: "unknown-permission" };

/**
 * An account as the user administration shows it.
 */
export type AccessAccount = {
  readonly id: string;
  readonly email: string;
  readonly displayName: string;
  readonly administrator: boolean;
  readonly blocked: boolean;
  readonly hasPassword: boolean;
  /** The groups it belongs to, ordered by display name. */
  readonly groups: readonly {
    readonly reference: string;
    readonly displayName: string;
    /** What the group stands for, such as a status, as display text. */
    readonly kind: string;
  }[];
  /** The names of every permission it holds, ordered by name. */
  readonly permissions: readonly string[];
  /** Whether the caller may grant or revoke its administration: never their own. */
  readonly canChangeAdministrator: boolean;
};

/**
 * How a change of an account ended: done, refused because it is the last
 * active administrator, or refused for another reason.
 */
export type AccountChangeResult = "done" | "last-administrator" | "refused";

/**
 * Creates the facade on the API client of the installation.
 */
export function createAccessFacade(rpc: RpcClient): AccessFacade {
  const assembly = createAccessAssembly(rpc);
  return {
    async session() {
      return externalSession(await assembly.accessService().session());
    },
    async login(email, password) {
      return externalLoginResult(
        await assembly.accessService().login(email, password),
      );
    },
    logout() {
      return assembly.accessService().logout();
    },
    users() {
      return assembly.accessService().users();
    },
    setAdministrator(id, administrator) {
      return assembly.accessService().setAdministrator(id, administrator);
    },
    setBlocked(id, blocked) {
      return assembly.accessService().setBlocked(id, blocked);
    },
    groupPermissions(group) {
      return assembly.accessService().groupPermissions(group);
    },
    setGroupPermissions(group, permissions) {
      return assembly.accessService().setGroupPermissions(group, permissions);
    },
  };
}

function externalSession(session: Session): AccessSession {
  return {
    user:
      session.user === null
        ? null
        : {
            displayName: session.user.displayName,
            email: session.user.email,
          },
    permissions: session.permissions,
  };
}

function externalLoginResult(outcome: LoginOutcome): LoginResult {
  switch (outcome.kind) {
    case "signed-in":
      return { kind: "signed-in", session: externalSession(outcome.session) };
    case "invalid-credentials":
      return { kind: "invalid-credentials" };
    case "throttled":
      return {
        kind: "throttled",
        retryAfterSeconds: outcome.retryAfterSeconds,
      };
  }
}
