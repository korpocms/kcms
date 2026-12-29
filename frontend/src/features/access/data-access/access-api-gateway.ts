import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type { RequestFailure } from "../../../core/result/public-api/request-result";
import type { AccessGateway } from "../domain/ports/access-gateway";
import type {
  AccountChangeOutcome,
  LinkMail,
  LinkMailProblem,
} from "../domain/model/accounts";
import type {
  Device,
  DeviceCreationOutcome,
  DeviceRevocationOutcome,
} from "../domain/model/devices";
import type { GroupPermissionsChangeOutcome } from "../domain/model/group-permissions";
import type {
  InvitationOutcome,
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
 * The AccessGateway on the Access operations of the API (ADR 030). A
 * refusal the user can act on becomes its own kind; every other failure is
 * passed on.
 */
export function createAccessApiGateway(rpc: RpcClient): AccessGateway {
  return {
    async session(signal) {
      const body: Body<"v1/access.session.get"> = {};
      const result = await rpc.call<ApiSession>("v1/access.session.get", body, {
        signal,
      });
      return result.kind === "success"
        ? { kind: "success", data: sessionOf(result.data) }
        : result;
    },

    async login(email, password): Promise<LoginOutcome> {
      const body: Body<"v1/access.login"> = { email, password };
      const result = await rpc.call<ApiSession>("v1/access.login", body, ONCE);
      if (result.kind === "success") {
        return { kind: "signed-in", session: sessionOf(result.data) };
      }
      return isRefusal(result, INVALID_CREDENTIALS)
        ? { kind: "invalid-credentials" }
        : throttledOr(result);
    },

    logout() {
      const body: Body<"v1/access.logout"> = {};
      return rpc.call<unknown>("v1/access.logout", body);
    },

    async users(signal) {
      const body: Body<"v1/access.users.list"> = {};
      const result = await rpc.call<components["schemas"]["UserList"]>(
        "v1/access.users.list",
        body,
        { signal },
      );
      if (result.kind !== "success") {
        return result;
      }
      const { users, linkMail } = result.data;
      return {
        kind: "success",
        data: { accounts: users, linkMail: linkMailOf(linkMail) },
      };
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
      const result = await rpc.call<
        components["schemas"]["IssuedPasswordLink"]
      >("v1/access.passwordLinks.issue", body, ONE_MAIL);
      if (result.kind !== "success") {
        if (isRefusal(result, MAIL_UNAVAILABLE)) {
          return { kind: "mail-unavailable" };
        }
        return isRefusal(result) ? { kind: "unknown-account" } : result;
      }
      const link = result.data;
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
    },

    async sendInvitation(id): Promise<InvitationOutcome> {
      const body: Body<"v1/access.users.sendInvitation"> = { userId: id };
      const result = await rpc.call<components["schemas"]["InvitationResult"]>(
        "v1/access.users.sendInvitation",
        body,
        ONE_MAIL,
      );
      if (result.kind !== "success") {
        if (isRefusal(result, ACCOUNT_HAS_PASSWORD)) {
          return { kind: "has-password" };
        }
        if (isRefusal(result, ACCOUNT_BLOCKED)) {
          return { kind: "blocked" };
        }
        return isRefusal(result) ? { kind: "unknown-account" } : result;
      }
      const { invitation } = result.data;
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
    },

    async requestPasswordReset(email): Promise<ResetRequestOutcome> {
      const body: Body<"v1/access.passwordReset.request"> = { email };
      const result = await rpc.call<unknown>(
        "v1/access.passwordReset.request",
        body,
        ONE_MAIL,
      );
      if (result.kind === "success") {
        return { kind: "requested" };
      }
      return isRefusal(result, MAIL_UNAVAILABLE)
        ? { kind: "unavailable" }
        : throttledOr(result);
    },

    async inspectPasswordLink(token, signal) {
      const body: Body<"v1/access.passwordLink.inspect"> = { token };
      const result = await rpc.call<
        components["schemas"]["PasswordLinkAccount"]
      >("v1/access.passwordLink.inspect", body, { signal });
      if (result.kind !== "success") {
        return isRefusal(result, INVALID_LINK)
          ? { kind: "success", data: { kind: "invalid" } }
          : result;
      }
      const account = result.data;
      return {
        kind: "success",
        data: {
          kind: "valid",
          linkKind: account.kind,
          displayName: account.displayName,
          email: account.email,
        },
      };
    },

    async setPasswordWithLink(token, password): Promise<LinkUseOutcome> {
      const body: Body<"v1/access.passwordLink.use"> = { token, password };
      const result = await rpc.call<ApiSession>(
        "v1/access.passwordLink.use",
        body,
        ONCE,
      );
      if (result.kind === "success") {
        return { kind: "signed-in", session: sessionOf(result.data) };
      }
      if (isRefusal(result, INVALID_LINK)) {
        return { kind: "invalid-link" };
      }
      return isRefusal(result, PASSWORD_REJECTED)
        ? { kind: "password-rejected" }
        : result;
    },

    async devices(signal) {
      const body: Body<"v1/access.devices.list"> = {};
      const result = await rpc.call<components["schemas"]["DeviceList"]>(
        "v1/access.devices.list",
        body,
        { signal },
      );
      return result.kind === "success"
        ? { kind: "success", data: result.data.devices.map(deviceOf) }
        : result;
    },

    async createDevice(name): Promise<DeviceCreationOutcome> {
      const body: Body<"v1/access.devices.create"> = { name };
      const result = await rpc.call<components["schemas"]["CreatedDevice"]>(
        "v1/access.devices.create",
        body,
        ONCE,
      );
      if (result.kind === "success") {
        const { device, username, password } = result.data;
        return {
          kind: "created",
          device: deviceOf(device),
          username,
          password,
        };
      }
      if (isRefusal(result, INVALID_DEVICE_NAME)) {
        return { kind: "invalid-name" };
      }
      return isRefusal(result, TOO_MANY_DEVICES)
        ? { kind: "too-many-devices" }
        : result;
    },

    async revokeDevice(id): Promise<DeviceRevocationOutcome> {
      const body: Body<"v1/access.devices.revoke"> = { id };
      const result = await rpc.call<components["schemas"]["DeviceList"]>(
        "v1/access.devices.revoke",
        body,
      );
      if (result.kind === "success") {
        return { kind: "revoked", devices: result.data.devices.map(deviceOf) };
      }
      return isRefusal(result, UNKNOWN_DEVICE)
        ? { kind: "unknown-device" }
        : result;
    },

    groupPermissions(group, signal) {
      const body: Body<"v1/access.groupPermissions.get"> = { group };
      return rpc.call<ApiGroupPermissions>(
        "v1/access.groupPermissions.get",
        body,
        { signal },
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
      const result = await rpc.call<ApiGroupPermissions>(
        "v1/access.groupPermissions.set",
        body,
      );
      if (result.kind === "success") {
        return { kind: "done", permissions: result.data };
      }
      return isRefusal(result, UNKNOWN_PERMISSION)
        ? { kind: "unknown-permission" }
        : result;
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

/** Whether a failure is a business error, with this code if one is given. */
function isRefusal(failure: RequestFailure, code?: number): boolean {
  return (
    failure.kind === "serverError" &&
    failure.status === UNPROCESSABLE &&
    (code === undefined || failure.code === code)
  );
}

/** The wait after too many requests, or the failure as it is. */
function throttledOr(
  failure: RequestFailure,
):
  | { readonly kind: "throttled"; readonly retryAfterSeconds: number }
  | RequestFailure {
  return failure.kind === "serverError" && failure.status === TOO_MANY_REQUESTS
    ? {
        kind: "throttled",
        retryAfterSeconds:
          failure.retryAfterSeconds ?? FALLBACK_RETRY_AFTER_SECONDS,
      }
    : failure;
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
  rpc: RpcClient,
  operation: Operation,
  body: Body<Operation>,
): Promise<AccountChangeOutcome> {
  const result = await rpc.call<unknown>(operation, body);
  if (result.kind === "success") {
    return { kind: "done" };
  }
  if (isRefusal(result, LAST_ADMINISTRATOR)) {
    return { kind: "last-administrator" };
  }
  if (isRefusal(result, NO_MEMBER)) {
    return { kind: "no-member" };
  }
  return isRefusal(result) ? { kind: "refused" } : result;
}
