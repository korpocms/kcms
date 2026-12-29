import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type { RequestFailure } from "../../../core/result/public-api/request-result";
import type {
  AdministratorOutcome,
  ClaimOutcome,
  DatabaseOutcome,
  MigrationOutcome,
  SetupInterruption,
  SetupStatus,
} from "../domain/model/setup";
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
 * (ADR 025). Business errors get their own kinds; other failures are
 * passed on.
 */
export function createInstallationApiGateway(
  rpc: RpcClient,
): InstallationGateway {
  return {
    async status(signal) {
      const body: Body<"v1/installation.status"> = {};
      const result = await rpc.call<ApiStatus>("v1/installation.status", body, {
        signal,
      });
      return result.kind === "success"
        ? { kind: "success", data: statusOf(result.data) }
        : result;
    },

    async claim(code): Promise<ClaimOutcome> {
      const body: Body<"v1/installation.claim"> = { code };
      const result = await rpc.call<ApiStatus>(
        "v1/installation.claim",
        body,
        ONCE,
      );
      if (result.kind === "success") {
        return { kind: "claimed", status: statusOf(result.data) };
      }
      if (
        result.kind === "serverError" &&
        result.status === TOO_MANY_REQUESTS
      ) {
        return {
          kind: "throttled",
          retryAfterSeconds:
            result.retryAfterSeconds ?? FALLBACK_RETRY_AFTER_SECONDS,
        };
      }
      switch (businessError(result)) {
        case WRONG_CODE:
          return { kind: "wrong-code" };
        case WRONG_STATE:
          return { kind: "wrong-state" };
        default:
          return result;
      }
    },

    async configureDatabase(connection): Promise<DatabaseOutcome> {
      const body: Body<"v1/installation.database.configure"> = {
        host: connection.host,
        port: connection.port,
        name: connection.name,
        user: connection.user,
        password: connection.password,
      };
      const result = await rpc.call<ApiStatus>(
        "v1/installation.database.configure",
        body,
        SLOW_STEP,
      );
      if (result.kind === "success") {
        return { kind: "configured", status: statusOf(result.data) };
      }
      switch (businessError(result)) {
        case CONNECTION_FAILED:
          return { kind: "connection-failed" };
        case PRIVILEGE_MISSING:
          return { kind: "privilege-missing" };
        default:
          return interruptionOr(result);
      }
    },

    async migrate(): Promise<MigrationOutcome> {
      const body: Body<"v1/installation.migrate"> = {};
      const result = await rpc.call<ApiStatus>(
        "v1/installation.migrate",
        body,
        SLOW_STEP,
      );
      return result.kind === "success"
        ? { kind: "migrated", status: statusOf(result.data) }
        : interruptionOr(result);
    },

    async createAdministrator(administrator): Promise<AdministratorOutcome> {
      const body: Body<"v1/installation.administrator.create"> = {
        email: administrator.email,
        displayName: administrator.displayName,
        password: administrator.password,
      };
      const result = await rpc.call<ApiStatus>(
        "v1/installation.administrator.create",
        body,
        ONCE,
      );
      if (result.kind === "success") {
        return { kind: "created", status: statusOf(result.data) };
      }
      return businessError(result) === ADMINISTRATOR_REJECTED
        ? { kind: "rejected" }
        : interruptionOr(result);
    },
  };
}

/** The business error code of a 422, or null for any other failure. */
function businessError(failure: RequestFailure): number | null {
  return failure.kind === "serverError" && failure.status === UNPROCESSABLE
    ? failure.code
    : null;
}

/** The interruption a failed step stands for, or the failure as it is. */
function interruptionOr(
  failure: RequestFailure,
): SetupInterruption | RequestFailure {
  switch (businessError(failure)) {
    case CLAIM_MISSING:
      return { kind: "claim-missing" };
    case WRONG_STATE:
      return { kind: "wrong-state" };
    default:
      return failure;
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
