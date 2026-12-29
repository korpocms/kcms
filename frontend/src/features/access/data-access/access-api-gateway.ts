import { ApiProblem } from "../../../core/network/public-api/api-problem";
import type { LegacyRpcClient } from "../../../core/network/public-api/legacy-clients";
import type { AccessGateway } from "../domain/ports/access-gateway";
import type {
  AccountChangeOutcome,
  AccountDirectory,
  LinkMail,
  LinkMailProblem,
} from "../domain/model/accounts";
import type {
  Device,
  DeviceCreationOutcome,
  DeviceRevocationOutcome,
} from "../domain/model/devices";
import type {
  GroupPermissions,
  GroupPermissionsChangeOutcome,
} from "../domain/model/group-permissions";
import type {
  InvitationOutcome,
  LinkCheck,
  LinkIssueOutcome,
  LinkUseOutcome,
  ResetRequestOutcome,
} from "../domain/model/password-links";
import type { LoginOutcome, Session } from "../domain/model/session";
import type { components, operations } from "./access-api-types";

type Body<Operation extends keyof operations> =
  operations[Operation]["requestBody"]["content"]["application/json"];
type ApiSession = components["schemas"]["Session"];
type ApiDevice = components["schemas"]["Device"];
type ApiGroupPermissions = components["schemas"]["GroupPermissions"];
type ApiLinkMailProblem = components["schemas"]["LinkMailProblem"];

/** AccessErrorCode InvalidCredentials of the Access API spec. */
const INVALID_CREDENTIALS = 1;
/** AccessErrorCode LastAdministrator of the Access API spec. */
const LAST_ADMINISTRATOR = 3;
/** AccessErrorCode UnknownPermission of the Access API spec. */
const UNKNOWN_PERMISSION = 4;
/** AccessErrorCode InvalidLink of the Access API spec. */
const INVALID_LINK = 7;
/** AccessErrorCode PasswordRejected of the Access API spec. */
const PASSWORD_REJECTED = 8;
/** AccessErrorCode MailUnavailable of the Access API spec. */
const MAIL_UNAVAILABLE = 9;
/** AccessErrorCode AccountHasPassword of the Access API spec. */
const ACCOUNT_HAS_PASSWORD = 10;
/** AccessErrorCode AccountBlocked of the Access API spec. */
const ACCOUNT_BLOCKED = 11;
/** AccessErrorCode NoMember of the Access API spec. */
const NO_MEMBER = 12;
/** AccessErrorCode InvalidDeviceName of the Access API spec. */
const INVALID_DEVICE_NAME = 13;
/** AccessErrorCode TooManyDevices of the Access API spec. */
const TOO_MANY_DEVICES = 14;
/** AccessErrorCode UnknownDevice of the Access API spec. */
const UNKNOWN_DEVICE = 15;
const UNPROCESSABLE = 422;
const TOO_MANY_REQUESTS = 429;
/** The wait if a 429 lacks its Retry-After header, which the spec requires. */
const FALLBACK_RETRY_AFTER_SECONDS = 60;

/** Sent once: a repetition could act twice or fail after a lost success. */
const ONCE = { retries: 0 };
/** Sent once, and the answer waits for the mail server. */
const ONE_MAIL = { retries: 0, timeoutSeconds: 30 };

/**
 * The AccessGateway on the Access operations of the API (ADR 030).
 */
export function createAccessApiGateway(rpc: LegacyRpcClient): AccessGateway {
  return {
    async session(): Promise<Session> {
      const body: Body<"v1/access.session.get"> = {};
      return sessionOf(
        await rpc.call<ApiSession>("v1/access.session.get", body),
      );
    },

    async login(email: string, password: string): Promise<LoginOutcome> {
      const body: Body<"v1/access.login"> = { email, password };
      try {
        const session = await rpc.call<ApiSession>(
          "v1/access.login",
          body,
          ONCE,
        );
        return { kind: "signed-in", session: sessionOf(session) };
      } catch (error) {
        if (!(error instanceof ApiProblem)) {
          throw error;
        }
        if (
          error.status === UNPROCESSABLE &&
          error.code === INVALID_CREDENTIALS
        ) {
          return { kind: "invalid-credentials" };
        }
        if (error.status === TOO_MANY_REQUESTS) {
          return {
            kind: "throttled",
            retryAfterSeconds:
              error.retryAfterSeconds ?? FALLBACK_RETRY_AFTER_SECONDS,
          };
        }
        throw error;
      }
    },

    async logout(): Promise<void> {
      const body: Body<"v1/access.logout"> = {};
      await rpc.call<Record<string, never>>("v1/access.logout", body);
    },

    async users(): Promise<AccountDirectory> {
      const body: Body<"v1/access.users.list"> = {};
      const list = await rpc.call<components["schemas"]["UserList"]>(
        "v1/access.users.list",
        body,
      );
      return { accounts: list.users, linkMail: linkMailOf(list.linkMail) };
    },

    setAdministrator(id, administrator) {
      return accountChange(rpc, "v1/access.users.setAdministrator", {
        id,
        administrator,
      });
    },

    setBlocked(id, blocked) {
      return accountChange(rpc, "v1/access.users.setBlocked", { id, blocked });
    },

    async issuePasswordLink(id, delivery): Promise<LinkIssueOutcome> {
      const body: Body<"v1/access.passwordLinks.issue"> = { id, delivery };
      try {
        const link = await rpc.call<
          components["schemas"]["IssuedPasswordLink"]
        >("v1/access.passwordLinks.issue", body, ONE_MAIL);
        const expiresAt = new Date(link.expiresAt);
        switch (link.outcome) {
          case "mailed":
            return { kind: "mailed", linkKind: link.kind, expiresAt };
          case "mailFailed":
            return {
              kind: "mail-failed",
              linkKind: link.kind,
              reason: problemOf(link.reason ?? "notDelivered"),
              url: absoluteAddress(link.url ?? ""),
              expiresAt,
            };
          case "shown":
            return {
              kind: "shown",
              linkKind: link.kind,
              url: absoluteAddress(link.url ?? ""),
              expiresAt,
            };
        }
      } catch (error) {
        if (error instanceof ApiProblem && error.status === UNPROCESSABLE) {
          return error.code === MAIL_UNAVAILABLE
            ? { kind: "mail-unavailable" }
            : { kind: "unknown-account" };
        }
        throw error;
      }
    },

    async sendInvitation(id): Promise<InvitationOutcome> {
      const body: Body<"v1/access.users.sendInvitation"> = { userId: id };
      try {
        const { invitation } = await rpc.call<
          components["schemas"]["InvitationResult"]
        >("v1/access.users.sendInvitation", body, ONE_MAIL);
        switch (invitation.status) {
          case "sent":
            return {
              kind: "sent",
              expiresAt: new Date(invitation.expiresAt ?? ""),
            };
          case "failed":
          case "unavailable":
            return {
              kind: invitation.status,
              reason: problemOf(invitation.reason ?? "notDelivered"),
              link:
                invitation.link === undefined ||
                invitation.expiresAt === undefined
                  ? null
                  : {
                      url: absoluteAddress(invitation.link),
                      expiresAt: new Date(invitation.expiresAt),
                    },
            };
        }
      } catch (error) {
        if (isProblem(error, ACCOUNT_HAS_PASSWORD)) {
          return { kind: "has-password" };
        }
        if (isProblem(error, ACCOUNT_BLOCKED)) {
          return { kind: "blocked" };
        }
        if (error instanceof ApiProblem && error.status === UNPROCESSABLE) {
          return { kind: "unknown-account" };
        }
        throw error;
      }
    },

    async requestPasswordReset(email): Promise<ResetRequestOutcome> {
      const body: Body<"v1/access.passwordReset.request"> = { email };
      try {
        await rpc.call<Record<string, never>>(
          "v1/access.passwordReset.request",
          body,
          ONE_MAIL,
        );
        return { kind: "requested" };
      } catch (error) {
        if (isProblem(error, MAIL_UNAVAILABLE)) {
          return { kind: "unavailable" };
        }
        if (error instanceof ApiProblem && error.status === TOO_MANY_REQUESTS) {
          return {
            kind: "throttled",
            retryAfterSeconds:
              error.retryAfterSeconds ?? FALLBACK_RETRY_AFTER_SECONDS,
          };
        }
        throw error;
      }
    },

    async inspectPasswordLink(token): Promise<LinkCheck> {
      const body: Body<"v1/access.passwordLink.inspect"> = { token };
      try {
        const account = await rpc.call<
          components["schemas"]["PasswordLinkAccount"]
        >("v1/access.passwordLink.inspect", body);
        return {
          kind: "valid",
          linkKind: account.kind,
          displayName: account.displayName,
          email: account.email,
        };
      } catch (error) {
        if (isProblem(error, INVALID_LINK)) {
          return { kind: "invalid" };
        }
        throw error;
      }
    },

    async setPasswordWithLink(token, password): Promise<LinkUseOutcome> {
      const body: Body<"v1/access.passwordLink.use"> = { token, password };
      try {
        const session = await rpc.call<ApiSession>(
          "v1/access.passwordLink.use",
          body,
          ONCE,
        );
        return { kind: "signed-in", session: sessionOf(session) };
      } catch (error) {
        if (isProblem(error, INVALID_LINK)) {
          return { kind: "invalid-link" };
        }
        if (isProblem(error, PASSWORD_REJECTED)) {
          return { kind: "password-rejected" };
        }
        throw error;
      }
    },

    async devices(): Promise<readonly Device[]> {
      const body: Body<"v1/access.devices.list"> = {};
      const list = await rpc.call<components["schemas"]["DeviceList"]>(
        "v1/access.devices.list",
        body,
      );
      return list.devices.map(deviceOf);
    },

    async createDevice(name): Promise<DeviceCreationOutcome> {
      const body: Body<"v1/access.devices.create"> = { name };
      try {
        const created = await rpc.call<components["schemas"]["CreatedDevice"]>(
          "v1/access.devices.create",
          body,
          ONCE,
        );
        return {
          kind: "created",
          device: deviceOf(created.device),
          username: created.username,
          password: created.password,
        };
      } catch (error) {
        if (isProblem(error, INVALID_DEVICE_NAME)) {
          return { kind: "invalid-name" };
        }
        if (isProblem(error, TOO_MANY_DEVICES)) {
          return { kind: "too-many-devices" };
        }
        throw error;
      }
    },

    async revokeDevice(id): Promise<DeviceRevocationOutcome> {
      const body: Body<"v1/access.devices.revoke"> = { id };
      try {
        const list = await rpc.call<components["schemas"]["DeviceList"]>(
          "v1/access.devices.revoke",
          body,
        );
        return { kind: "revoked", devices: list.devices.map(deviceOf) };
      } catch (error) {
        if (isProblem(error, UNKNOWN_DEVICE)) {
          return { kind: "unknown-device" };
        }
        throw error;
      }
    },

    groupPermissions(group): Promise<GroupPermissions> {
      const body: Body<"v1/access.groupPermissions.get"> = { group };
      return rpc.call<ApiGroupPermissions>(
        "v1/access.groupPermissions.get",
        body,
      );
    },

    async setGroupPermissions(
      group,
      permissions,
    ): Promise<GroupPermissionsChangeOutcome> {
      const body: Body<"v1/access.groupPermissions.set"> = {
        group,
        permissions,
      };
      try {
        return {
          kind: "done",
          permissions: await rpc.call<ApiGroupPermissions>(
            "v1/access.groupPermissions.set",
            body,
          ),
        };
      } catch (error) {
        if (
          error instanceof ApiProblem &&
          error.status === UNPROCESSABLE &&
          error.code === UNKNOWN_PERMISSION
        ) {
          return { kind: "unknown-permission" };
        }
        throw error;
      }
    },
  };
}

function deviceOf(device: ApiDevice): Device {
  return {
    id: device.id,
    name: device.name,
    createdAt: new Date(device.createdAt),
    lastUsedAt: device.lastUsedAt === null ? null : new Date(device.lastUsedAt),
  };
}

function isProblem(error: unknown, code: number): boolean {
  return (
    error instanceof ApiProblem &&
    error.status === UNPROCESSABLE &&
    error.code === code
  );
}

/**
 * The server gives a path while the installation knows no origin of its
 * own; it is completed with the origin the app runs on (ADR 030).
 */
function absoluteAddress(url: string): string {
  return new URL(url, globalThis.location.origin).href;
}

function problemOf(problem: ApiLinkMailProblem): LinkMailProblem {
  switch (problem) {
    case "mainAddressMissing":
      return "main-address-missing";
    case "mailNotConfigured":
      return "mail-not-configured";
    case "notDelivered":
      return "not-delivered";
  }
}

/**
 * The spec never names notDelivered for the availability; should it, the
 * mail server is what to check.
 */
function linkMailOf(linkMail: components["schemas"]["LinkMail"]): LinkMail {
  if (linkMail.available) {
    return { kind: "available" };
  }
  const reason = problemOf(linkMail.reason ?? "mailNotConfigured");
  return {
    kind: "unavailable",
    reason: reason === "not-delivered" ? "mail-not-configured" : reason,
  };
}

function sessionOf(session: ApiSession): Session {
  return {
    user:
      session.user === null
        ? null
        : {
            displayName: session.user.displayName,
            email: session.user.email,
          },
    permissions: [...session.permissions],
    timeZone: session.timeZone,
    parallelRequests: session.parallelRequests,
  };
}

async function accountChange<Operation extends keyof operations>(
  rpc: LegacyRpcClient,
  operation: Operation,
  body: Body<Operation>,
): Promise<AccountChangeOutcome> {
  try {
    await rpc.call<unknown>(operation, body);
    return "done";
  } catch (error) {
    if (error instanceof ApiProblem && error.status === UNPROCESSABLE) {
      switch (error.code) {
        case LAST_ADMINISTRATOR:
          return "last-administrator";
        case NO_MEMBER:
          return "no-member";
        default:
          return "refused";
      }
    }
    throw error;
  }
}
