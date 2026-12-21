import { ApiProblem } from "../../../core/network/public-api/api-problem";
import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type {
  DecisionOutcome,
  LinkableMember,
  RequestRecord,
} from "../domain/model/requests";
import type { RegistrationGateway } from "../domain/ports/registration-gateway";
import type { components, operations } from "./registration-api-types";

type Body<Operation extends keyof operations> =
  operations[Operation]["requestBody"]["content"]["application/json"];

/** RegistrationErrorCode EmailTaken of the Registration API spec. */
const EMAIL_TAKEN = 3;
/** RegistrationErrorCode MemberHasAccount of the Registration API spec. */
const MEMBER_HAS_ACCOUNT = 5;
const FORBIDDEN = 403;
const UNPROCESSABLE = 422;

/**
 * The RegistrationGateway on the Registration operations of the API.
 */
export function createRegistrationApiGateway(
  rpc: RpcClient,
): RegistrationGateway {
  return {
    async submit(draft) {
      const body: Body<"v1/registration.submit"> = draft;
      try {
        await rpc.call<Record<string, never>>("v1/registration.submit", body);
        return "received";
      } catch (error) {
        if (error instanceof ApiProblem && error.status === UNPROCESSABLE) {
          return "invalid";
        }
        throw error;
      }
    },

    async requests(archived: boolean): Promise<readonly RequestRecord[]> {
      const body: Body<"v1/registration.requests.list"> = { archived };
      return (
        await rpc.call<components["schemas"]["RequestList"]>(
          "v1/registration.requests.list",
          body,
        )
      ).requests;
    },

    async memberChoices(): Promise<
      readonly LinkableMember[] | "not-permitted"
    > {
      const body: Body<"v1/registration.memberChoices"> = {};
      try {
        return (
          await rpc.call<components["schemas"]["LinkableMemberList"]>(
            "v1/registration.memberChoices",
            body,
          )
        ).members;
      } catch (error) {
        if (error instanceof ApiProblem && error.status === FORBIDDEN) {
          return "not-permitted";
        }
        throw error;
      }
    },

    create(id, memberId) {
      return decision(rpc, "v1/registration.requests.create", {
        id,
        memberId,
      });
    },

    archive(id) {
      return decision(rpc, "v1/registration.requests.archive", { id });
    },

    restore(id) {
      return decision(rpc, "v1/registration.requests.restore", { id });
    },
  };
}

async function decision<Operation extends keyof operations>(
  rpc: RpcClient,
  operation: Operation,
  body: Body<Operation>,
): Promise<DecisionOutcome> {
  try {
    await rpc.call<unknown>(operation, body);
    return "done";
  } catch (error) {
    if (!(error instanceof ApiProblem)) {
      throw error;
    }
    if (error.status === FORBIDDEN) {
      return "not-permitted";
    }
    if (error.status === UNPROCESSABLE) {
      switch (error.code) {
        case EMAIL_TAKEN:
          return "email-taken";
        case MEMBER_HAS_ACCOUNT:
          return "member-has-account";
        default:
          return "refused";
      }
    }
    throw error;
  }
}
