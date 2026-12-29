import type { RpcClient } from "../../../../core/network/public-api/rpc-client";
import type {
  RequestFailure,
  RequestResult,
} from "../../../../core/result/public-api/request-result";
import { createAccessAssembly } from "../internal/assembly/access-assembly";
import type { LinkUseOutcome } from "../model/password-links";
import type { LoginOutcome, Session } from "../model/session";
import type { AccessSession, LoginResult } from "./access-session";

/**
 * The Access feature for the rest of the frontend: the current session,
 * login, and logout (ADR 030). A plain object; app/composition creates it
 * and passes it to the feature's screens through AccessFacadeProvider. A
 * read runs until its signal cancels it.
 */
export type AccessFacade = {
  /** The current session; its user is null without a valid session. */
  session(signal: AbortSignal): Promise<RequestResult<AccessSession>>;
  /** Logs in with an e-mail address and a password. */
  login(email: string, password: string): Promise<LoginResult>;
  /** Ends the current session. It succeeds without a session as well. */
  logout(): Promise<RequestResult<unknown>>;
  /**
   * Every account, and whether password links can be mailed now; needs
   * access.users.manage.
   */
  users(signal: AbortSignal): Promise<RequestResult<AccessAccountDirectory>>;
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
  /**
   * Mails an account without a password a new activation link; needs
   * access.users.manage. The result carries the link only if it was not
   * mailed and the user may see links.
   */
  sendInvitation(id: string): Promise<InvitationResult>;
  /**
   * Asks for a link that resets the password of the account with this
   * e-mail address. It needs no session, and the result never tells
   * whether the account exists.
   */
  requestPasswordReset(email: string): Promise<PasswordResetRequestResult>;
  /** The account of a password link, without using the link up. */
  inspectPasswordLink(
    token: string,
    signal: AbortSignal,
  ): Promise<RequestResult<PasswordLinkCheckResult>>;
  /** Sets the password with a link and signs in with a new session. */
  setPasswordWithLink(
    token: string,
    password: string,
  ): Promise<PasswordLinkUseResult>;
  /** The caller's devices that sync contacts, newest first (ADR 046). */
  devices(signal: AbortSignal): Promise<RequestResult<readonly AccessDevice[]>>;
  /**
   * Adds a device with a password of its own. The result carries the
   * password, which is never available again, so do not cache it.
   */
  createDevice(name: string): Promise<DeviceCreationResult>;
  /** Revokes a device of the caller; its contacts go at its next sync. */
  revokeDevice(id: string): Promise<DeviceRevocationResult>;
  /** The permissions a group grants; needs access.groupPermissions.manage. */
  groupPermissions(
    group: string,
    signal: AbortSignal,
  ): Promise<RequestResult<AccessGroupPermissions>>;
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
 * How a change of a group's permissions ended: done, refused because a
 * permission can no longer be granted, or failed.
 */
export type GroupPermissionsChangeResult =
  | { readonly kind: "done"; readonly permissions: AccessGroupPermissions }
  | { readonly kind: "unknown-permission" }
  | RequestFailure;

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
 * Why a password link was not mailed: the instance lacks its main
 * address or a mail server, or the mail server could not be reached or
 * refused the mail.
 */
export type LinkMailProblem =
  | "main-address-missing"
  | "mail-not-configured"
  | "not-delivered";

/**
 * The accounts, and whether password links can be mailed now.
 */
export type AccessAccountDirectory = {
  readonly accounts: readonly AccessAccount[];
  readonly linkMail:
    | { readonly kind: "available" }
    | {
        readonly kind: "unavailable";
        readonly reason: Exclude<LinkMailProblem, "not-delivered">;
      };
};

/**
 * How a change of an account ended: done, refused because it is the last
 * active administrator or has no member, refused for another reason, or
 * failed.
 */
export type AccountChangeResult =
  | { readonly kind: "done" }
  | { readonly kind: "last-administrator" }
  | { readonly kind: "no-member" }
  | { readonly kind: "refused" }
  | RequestFailure;

/**
 * What a password link is for: activation sets the first password of an
 * account, reset replaces the password it has.
 */
export type PasswordLinkKind = "activation" | "reset";

/**
 * How issuing a password link ended: shown with its address, which is
 * never available again, mailed, issued but its mail failed, so it is
 * shown instead, refused because links cannot be mailed now, refused
 * because the account no longer exists, or failed without a link. It may
 * carry the link, so do not cache it.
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
  | {
      readonly kind: "mail-failed";
      readonly linkKind: PasswordLinkKind;
      readonly reason: LinkMailProblem;
      readonly url: string;
      readonly expiresAt: Date;
    }
  | { readonly kind: "mail-unavailable" }
  | { readonly kind: "unknown-account" }
  | RequestFailure;

/**
 * How sending an invitation ended: mailed, failed after its link was
 * issued, or not mailed because links cannot be mailed now. A failed or
 * unavailable invitation carries its link, shown only this once, only
 * for those who may see links, so do not cache it. It is refused for
 * accounts with a password, blocked accounts, and accounts that no longer
 * exist. A request failure means that the server did not say how it
 * ended.
 */
export type InvitationResult =
  | { readonly kind: "sent"; readonly expiresAt: Date }
  | {
      readonly kind: "failed" | "unavailable";
      readonly reason: LinkMailProblem;
      readonly link: {
        readonly url: string;
        readonly expiresAt: Date;
      } | null;
    }
  | { readonly kind: "has-password" }
  | { readonly kind: "blocked" }
  | { readonly kind: "unknown-account" }
  | RequestFailure;

/**
 * How asking for a reset link ended: requested, which says nothing about
 * whether the address belongs to an account, refused because links
 * cannot be mailed now, refused for retryAfterSeconds after too many
 * requests (ADR 030), or failed.
 */
export type PasswordResetRequestResult =
  | { readonly kind: "requested" }
  | { readonly kind: "unavailable" }
  | { readonly kind: "throttled"; readonly retryAfterSeconds: number }
  | RequestFailure;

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
 * longer valid, the password breaks a rule, or failed.
 */
export type PasswordLinkUseResult =
  | { readonly kind: "signed-in"; readonly session: AccessSession }
  | { readonly kind: "invalid-link" }
  | { readonly kind: "password-rejected" }
  | RequestFailure;

/**
 * A device of the caller that syncs contacts with a password of its own.
 * lastUsedAt is null while it never logged in.
 */
export type AccessDevice = {
  readonly id: string;
  readonly name: string;
  readonly createdAt: Date;
  readonly lastUsedAt: Date | null;
};

/**
 * How adding a device ended: created, with the login its app needs,
 * refused because of its name or because the account has too many devices,
 * or failed.
 */
export type DeviceCreationResult =
  | {
      readonly kind: "created";
      readonly device: AccessDevice;
      readonly username: string;
      readonly password: string;
    }
  | { readonly kind: "invalid-name" }
  | { readonly kind: "too-many-devices" }
  | RequestFailure;

/**
 * How revoking a device ended: revoked, with the devices left, revoked
 * before, or failed.
 */
export type DeviceRevocationResult =
  | { readonly kind: "revoked"; readonly devices: readonly AccessDevice[] }
  | { readonly kind: "unknown-device" }
  | RequestFailure;

/**
 * Creates the facade on the API client of the installation.
 */
export function createAccessFacade(rpc: RpcClient): AccessFacade {
  const assembly = createAccessAssembly(rpc);
  return {
    async session(signal) {
      const result = await assembly.accessService().session(signal);
      return result.kind === "success"
        ? { kind: "success", data: externalSession(result.data) }
        : result;
    },
    async login(email, password) {
      return externalLoginResult(
        await assembly.accessService().login(email, password),
      );
    },
    logout() {
      return assembly.accessService().logout();
    },
    users(signal) {
      return assembly.accessService().users(signal);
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
    sendInvitation(id) {
      return assembly.accessService().sendInvitation(id);
    },
    requestPasswordReset(email) {
      return assembly.accessService().requestPasswordReset(email);
    },
    inspectPasswordLink(token, signal) {
      return assembly.accessService().inspectPasswordLink(token, signal);
    },
    async setPasswordWithLink(token, password) {
      return externalLinkUseResult(
        await assembly.accessService().setPasswordWithLink(token, password),
      );
    },
    devices(signal) {
      return assembly.accessService().devices(signal);
    },
    createDevice(name) {
      return assembly.accessService().createDevice(name);
    },
    revokeDevice(id) {
      return assembly.accessService().revokeDevice(id);
    },
    groupPermissions(group, signal) {
      return assembly.accessService().groupPermissions(group, signal);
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
    timeZone: session.timeZone,
    parallelRequests: session.parallelRequests,
  };
}

function externalLoginResult(outcome: LoginOutcome): LoginResult {
  return outcome.kind === "signed-in"
    ? { kind: "signed-in", session: externalSession(outcome.session) }
    : outcome;
}

function externalLinkUseResult(outcome: LinkUseOutcome): PasswordLinkUseResult {
  return outcome.kind === "signed-in"
    ? { kind: "signed-in", session: externalSession(outcome.session) }
    : outcome;
}
