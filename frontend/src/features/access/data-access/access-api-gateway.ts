import { ApiProblem } from "../../../core/network/public-api/api-problem";
import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type { AccessGateway } from "../domain/ports/access-gateway";
import type { Account, AccountChangeOutcome } from "../domain/model/accounts";
import type {
  GroupPermissions,
  GroupPermissionsChangeOutcome,
} from "../domain/model/group-permissions";
import type {
  LinkCheck,
  LinkIssueOutcome,
  LinkUseOutcome,
} from "../domain/model/password-links";
import type { LoginOutcome, Session } from "../domain/model/session";
import type { components, operations } from "./access-api-types";

type Body<Operation extends keyof operations> =
  operations[Operation]["requestBody"]["content"]["application/json"];
type ApiSession = components["schemas"]["Session"];
type ApiGroupPermissions = components["schemas"]["GroupPermissions"];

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
const UNPROCESSABLE = 422;
const TOO_MANY_REQUESTS = 429;
/** The wait if a 429 lacks its Retry-After header, which the spec requires. */
const FALLBACK_RETRY_AFTER_SECONDS = 60;

/**
 * The AccessGateway on the Access operations of the API (ADR 030).
 */
export function createAccessApiGateway(rpc: RpcClient): AccessGateway {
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
        const session = await rpc.call<ApiSession>("v1/access.login", body);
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

    async users(): Promise<readonly Account[]> {
      const body: Body<"v1/access.users.list"> = {};
      return (
        await rpc.call<components["schemas"]["UserList"]>(
          "v1/access.users.list",
          body,
        )
      ).users;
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
        >("v1/access.passwordLinks.issue", body);
        const expiresAt = new Date(link.expiresAt);
        return link.url === null
          ? { kind: "mailed", linkKind: link.kind, expiresAt }
          : {
              kind: "shown",
              linkKind: link.kind,
              url: absoluteAddress(link.url),
              expiresAt,
            };
      } catch (error) {
        if (error instanceof ApiProblem && error.status === UNPROCESSABLE) {
          return error.code === MAIL_UNAVAILABLE
            ? { kind: "mail-unavailable" }
            : { kind: "unknown-account" };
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
  };
}

async function accountChange<Operation extends keyof operations>(
  rpc: RpcClient,
  operation: Operation,
  body: Body<Operation>,
): Promise<AccountChangeOutcome> {
  try {
    await rpc.call<unknown>(operation, body);
    return "done";
  } catch (error) {
    if (error instanceof ApiProblem && error.status === UNPROCESSABLE) {
      return error.code === LAST_ADMINISTRATOR
        ? "last-administrator"
        : "refused";
    }
    throw error;
  }
}
