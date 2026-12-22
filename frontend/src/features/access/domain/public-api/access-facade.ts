import type { RpcClient } from "../../../../core/network/public-api/rpc-client";
import { createAccessAssembly } from "../internal/assembly/access-assembly";
import type { LinkUseOutcome } from "../model/password-links";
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
  /**
   * Issues a password link for an account and mails it or returns it
   * once; needs access.passwordLinks.issue (ADR 030).
   */
  issuePasswordLink(
    id: string,
    delivery: "mail" | "show",
  ): Promise<PasswordLinkIssueResult>;
  /** The account of a password link, without using the link up. */
  inspectPasswordLink(token: string): Promise<PasswordLinkCheckResult>;
  /** Sets the password with a link and signs in with a new session. */
  setPasswordWithLink(
    token: string,
    password: string,
  ): Promise<PasswordLinkUseResult>;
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
    /** The feature that declares it, such as members. */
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
  /** Whether the caller may change its administration and block: never their own. */
  readonly canAdminister: boolean;
};

/**
 * How a change of an account ended: done, refused because it is the last
 * active administrator, or refused for another reason.
 */
export type AccountChangeResult = "done" | "last-administrator" | "refused";

/**
 * What a password link is for: activation sets the first password of an
 * account, reset replaces the password it has.
 */
export type PasswordLinkKind = "activation" | "reset";

/**
 * How issuing a password link ended: shown with its address, which is
 * never available again, mailed, refused because the installation cannot
 * send e-mail, or refused because the account no longer exists.
 */
export type PasswordLinkIssueResult =
  | {
      readonly kind: "shown";
      readonly linkKind: PasswordLinkKind;
      readonly url: string;
      readonly expiresAt: Date;
    }
  | {
      readonly kind: "mailed";
      readonly linkKind: PasswordLinkKind;
      readonly expiresAt: Date;
    }
  | { readonly kind: "mail-unavailable" }
  | { readonly kind: "unknown-account" };

/**
 * Whether a password link can be used, and for which account. Unknown,
 * expired, used, and replaced links are not told apart.
 */
export type PasswordLinkCheckResult =
  | {
      readonly kind: "valid";
      readonly linkKind: PasswordLinkKind;
      readonly displayName: string;
      readonly email: string;
    }
  | { readonly kind: "invalid" };

/**
 * How setting a password with a link ended: signed in, the link is no
 * longer valid, or the password breaks a rule. Other failures reject the
 * promise.
 */
export type PasswordLinkUseResult =
  | { readonly kind: "signed-in"; readonly session: AccessSession }
  | { readonly kind: "invalid-link" }
  | { readonly kind: "password-rejected" };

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
    issuePasswordLink(id, delivery) {
      return assembly.accessService().issuePasswordLink(id, delivery);
    },
    inspectPasswordLink(token) {
      return assembly.accessService().inspectPasswordLink(token);
    },
    async setPasswordWithLink(token, password) {
      return externalLinkUseResult(
        await assembly.accessService().setPasswordWithLink(token, password),
      );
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

function externalLinkUseResult(outcome: LinkUseOutcome): PasswordLinkUseResult {
  switch (outcome.kind) {
    case "signed-in":
      return { kind: "signed-in", session: externalSession(outcome.session) };
    case "invalid-link":
      return { kind: "invalid-link" };
    case "password-rejected":
      return { kind: "password-rejected" };
  }
}
