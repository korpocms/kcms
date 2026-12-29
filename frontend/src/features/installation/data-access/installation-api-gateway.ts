import { ApiProblem } from "../../../core/network/public-api/api-problem";
import type { LegacyRpcClient } from "../../../core/network/public-api/legacy-clients";
import type { SetupInterruption, SetupStatus } from "../domain/model/setup";
import type { InstallationGateway } from "../domain/ports/installation-gateway";
import type { components, operations } from "./installation-api-types";

type Body<Operation extends keyof operations> =
  operations[Operation]["requestBody"]["content"]["application/json"];
type ApiStatus = components["schemas"]["InstallationStatus"];

/** The InstallationErrorCode values of the Installation API spec. */
const WRONG_CODE = 1;
const CLAIM_MISSING = 2;
const CONNECTION_FAILED = 3;
const WRONG_STATE = 4;
const ADMINISTRATOR_REJECTED = 5;
const PRIVILEGE_MISSING = 6;
const UNPROCESSABLE = 422;
const TOO_MANY_REQUESTS = 429;
/** The wait if a 429 lacks its Retry-After header, which the spec requires. */
const FALLBACK_RETRY_AFTER_SECONDS = 60;

/** Sent once: a repetition would fail after a lost success. */
const ONCE = { retries: 0 };
/** Connecting to a slow database server and migrating take long. */
const SLOW_STEP = { timeoutSeconds: 60 };

/**
 * The InstallationGateway on the Installation operations of the API
 * (ADR 025). Business errors become outcomes; other errors reject.
 */
export function createInstallationApiGateway(
  rpc: LegacyRpcClient,
): InstallationGateway {
  return {
    async status() {
      const body: Body<"v1/installation.status"> = {};
      return statusOf(
        await rpc.call<ApiStatus>("v1/installation.status", body),
      );
    },

    async claim(code) {
      const body: Body<"v1/installation.claim"> = { code };
      try {
        const status = await rpc.call<ApiStatus>(
          "v1/installation.claim",
          body,
          ONCE,
        );
        return { kind: "claimed", status: statusOf(status) };
      } catch (error) {
        if (error instanceof ApiProblem && error.status === TOO_MANY_REQUESTS) {
          return {
            kind: "throttled",
            retryAfterSeconds:
              error.retryAfterSeconds ?? FALLBACK_RETRY_AFTER_SECONDS,
          };
        }
        switch (businessError(error)) {
          case WRONG_CODE:
            return { kind: "wrong-code" };
          case WRONG_STATE:
            return { kind: "wrong-state" };
          default:
            throw error;
        }
      }
    },

    async configureDatabase(connection) {
      const body: Body<"v1/installation.database.configure"> = {
        host: connection.host,
        port: connection.port,
        name: connection.name,
        user: connection.user,
        password: connection.password,
      };
      try {
        const status = await rpc.call<ApiStatus>(
          "v1/installation.database.configure",
          body,
          SLOW_STEP,
        );
        return { kind: "configured", status: statusOf(status) };
      } catch (error) {
        switch (businessError(error)) {
          case CONNECTION_FAILED:
            return { kind: "connection-failed" };
          case PRIVILEGE_MISSING:
            return { kind: "privilege-missing" };
          default:
            return interruptionOf(error);
        }
      }
    },

    async migrate() {
      const body: Body<"v1/installation.migrate"> = {};
      try {
        const status = await rpc.call<ApiStatus>(
          "v1/installation.migrate",
          body,
          SLOW_STEP,
        );
        return { kind: "migrated", status: statusOf(status) };
      } catch (error) {
        return interruptionOf(error);
      }
    },

    async createAdministrator(administrator) {
      const body: Body<"v1/installation.administrator.create"> = {
        email: administrator.email,
        displayName: administrator.displayName,
        password: administrator.password,
      };
      try {
        const status = await rpc.call<ApiStatus>(
          "v1/installation.administrator.create",
          body,
          ONCE,
        );
        return { kind: "created", status: statusOf(status) };
      } catch (error) {
        if (businessError(error) === ADMINISTRATOR_REJECTED) {
          return { kind: "rejected" };
        }
        return interruptionOf(error);
      }
    },
  };
}

/**
 * The business error code of a 422 problem, or null for any other error.
 */
function businessError(error: unknown): number | null {
  return error instanceof ApiProblem && error.status === UNPROCESSABLE
    ? error.code
    : null;
}

/**
 * The interruption a step error stands for; rethrows any other error.
 */
function interruptionOf(error: unknown): SetupInterruption {
  switch (businessError(error)) {
    case CLAIM_MISSING:
      return { kind: "claim-missing" };
    case WRONG_STATE:
      return { kind: "wrong-state" };
    default:
      throw error;
  }
}

function statusOf(status: ApiStatus): SetupStatus {
  return {
    step: status.state,
    suggestedDatabase:
      status.database === null
        ? null
        : {
            host: status.database.host,
            port: status.database.port,
            name: status.database.name,
            user: status.database.user,
          },
  };
}
