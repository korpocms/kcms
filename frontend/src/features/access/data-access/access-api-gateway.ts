import { ApiProblem } from "../../../core/network/public-api/api-problem";
import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type { AccessGateway } from "../domain/ports/access-gateway";
import type { LoginOutcome, Session } from "../domain/model/session";
import type { components, operations } from "./access-api-types";

type Body<Operation extends keyof operations> =
  operations[Operation]["requestBody"]["content"]["application/json"];
type ApiSession = components["schemas"]["Session"];

/** AccessErrorCode InvalidCredentials of api/features/access.yaml. */
const INVALID_CREDENTIALS = 1;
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
  };
}
