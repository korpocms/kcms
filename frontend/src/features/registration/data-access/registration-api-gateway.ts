import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type { RequestFailure } from "../../../core/result/public-api/request-result";
import type {
  CreationOutcome,
  DecisionOutcome,
  Invitation,
  InvitationMail,
  InvitationProblem,
  SubmitOutcome,
} from "../domain/model/requests";
import type { RegistrationGateway } from "../domain/ports/registration-gateway";
import type { components, operations } from "./registration-api-types";

type Body<Operation extends keyof operations> =
  operations[Operation]["requestBody"]["content"]["application/json"];

type ApiInvitationProblem = components["schemas"]["InvitationProblem"];

/** RegistrationErrorCode EmailTaken of the Registration API spec. */
const EMAIL_TAKEN = 3;
/** RegistrationErrorCode MemberHasAccount of the Registration API spec. */
const MEMBER_HAS_ACCOUNT = 5;
const FORBIDDEN = 403;
const UNPROCESSABLE = 422;

/** Sent once: a repetition could file the request twice. */
const ONCE = { retries: 0 };
/** Sent once, and the answer waits for the mail server. */
const ONE_MAIL = { retries: 0, timeoutSeconds: 30 };

/**
 * The RegistrationGateway on the Registration operations of the API. A
 * refusal becomes its own kind; every other failure is passed on.
 */
export function createRegistrationApiGateway(
  rpc: RpcClient,
): RegistrationGateway {
  return {
    async submit(draft): Promise<SubmitOutcome> {
      const body: Body<"v1/registration.submit"> = draft;
      const result = await rpc.call<unknown>(
        "v1/registration.submit",
        body,
        ONCE,
      );
      if (result.kind === "success") {
        return { kind: "received" };
      }
      return result.kind === "serverError" && result.status === UNPROCESSABLE
        ? { kind: "invalid" }
        : result;
    },

    async requests(archived, signal) {
      const body: Body<"v1/registration.requests.list"> = { archived };
      const result = await rpc.call<components["schemas"]["RequestList"]>(
        "v1/registration.requests.list",
        body,
        { signal },
      );
      return result.kind === "success"
        ? { kind: "success", data: result.data.requests }
        : result;
    },

    async memberChoices(signal) {
      const body: Body<"v1/registration.memberChoices"> = {};
      const result = await rpc.call<
        components["schemas"]["LinkableMemberList"]
      >("v1/registration.memberChoices", body, { signal });
      if (result.kind !== "success") {
        return result.kind === "serverError" && result.status === FORBIDDEN
          ? { kind: "success", data: "not-permitted" }
          : result;
      }
      const { members, statuses, invitationMail } = result.data;
      return {
        kind: "success",
        data: {
          members,
          statuses,
          invitationMail: invitationMailOf(invitationMail),
        },
      };
    },

    async create(id, memberId, status): Promise<CreationOutcome> {
      const body: Body<"v1/registration.requests.create"> = {
        id,
        memberId,
        status,
      };
      const result = await rpc.call<components["schemas"]["RequestCreated"]>(
        "v1/registration.requests.create",
        body,
        ONE_MAIL,
      );
      return result.kind === "success"
        ? {
            kind: "created",
            invitation: invitationOf(result.data.invitation),
          }
        : refusalOr(result);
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
  const result = await rpc.call<unknown>(operation, body);
  return result.kind === "success" ? { kind: "done" } : refusalOr(result);
}

/** Why a decision was refused, or the failure as it is. */
function refusalOr(
  failure: RequestFailure,
): Exclude<DecisionOutcome, { readonly kind: "done" }> {
  if (failure.kind !== "serverError") {
    return failure;
  }
  switch (failure.status) {
    case FORBIDDEN:
      return { kind: "not-permitted" };
    case UNPROCESSABLE:
      switch (failure.code) {
        case EMAIL_TAKEN:
          return { kind: "email-taken" };
        case MEMBER_HAS_ACCOUNT:
          return { kind: "member-has-account" };
        default:
          return { kind: "refused" };
      }
    default:
      return failure;
  }
}

function invitationOf(
  invitation: components["schemas"]["AccountInvitation"],
): Invitation {
  switch (invitation.status) {
    case "sent":
      return { kind: "sent", expiresAt: new Date(invitation.expiresAt ?? "") };
    case "failed":
    case "unavailable":
      return {
        kind: "not-sent",
        reason: problemOf(invitation.reason ?? "notIssued"),
        link:
          invitation.link === undefined || invitation.expiresAt === undefined
            ? null
            : {
                url: absoluteAddress(invitation.link),
                expiresAt: new Date(invitation.expiresAt),
              },
      };
  }
}

/**
 * The spec names only mainAddressMissing and mailNotConfigured for the
 * availability; anything else means mail is what to check.
 */
function invitationMailOf(
  mail: components["schemas"]["InvitationMail"],
): InvitationMail {
  if (mail.available) {
    return { kind: "available" };
  }
  const reason = problemOf(mail.reason ?? "mailNotConfigured");
  return {
    kind: "unavailable",
    reason:
      reason === "main-address-missing"
        ? "main-address-missing"
        : "mail-not-configured",
  };
}

function problemOf(problem: ApiInvitationProblem): InvitationProblem {
  switch (problem) {
    case "mainAddressMissing":
      return "main-address-missing";
    case "mailNotConfigured":
      return "mail-not-configured";
    case "notDelivered":
      return "not-delivered";
    case "notIssued":
      return "not-issued";
  }
}

/**
 * Without a main address the link is a path below the instance's
 * origin, which the browser completes.
 */
function absoluteAddress(url: string): string {
  return new URL(url, globalThis.location.origin).href;
}
