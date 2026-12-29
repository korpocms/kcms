import { ApiProblem } from "../../../core/network/public-api/api-problem";
import type { LegacyRpcClient } from "../../../core/network/public-api/legacy-clients";
import type {
  CreationOutcome,
  DecisionOutcome,
  Invitation,
  InvitationMail,
  InvitationProblem,
  MemberChoices,
  RequestRecord,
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
 * The RegistrationGateway on the Registration operations of the API.
 */
export function createRegistrationApiGateway(
  rpc: LegacyRpcClient,
): RegistrationGateway {
  return {
    async submit(draft) {
      const body: Body<"v1/registration.submit"> = draft;
      try {
        await rpc.call<Record<string, never>>(
          "v1/registration.submit",
          body,
          ONCE,
        );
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

    async memberChoices(): Promise<MemberChoices | "not-permitted"> {
      const body: Body<"v1/registration.memberChoices"> = {};
      try {
        const choices = await rpc.call<
          components["schemas"]["LinkableMemberList"]
        >("v1/registration.memberChoices", body);
        return {
          members: choices.members,
          statuses: choices.statuses,
          invitationMail: invitationMailOf(choices.invitationMail),
        };
      } catch (error) {
        if (error instanceof ApiProblem && error.status === FORBIDDEN) {
          return "not-permitted";
        }
        throw error;
      }
    },

    async create(id, memberId, status): Promise<CreationOutcome> {
      const body: Body<"v1/registration.requests.create"> = {
        id,
        memberId,
        status,
      };
      try {
        const { invitation } = await rpc.call<
          components["schemas"]["RequestCreated"]
        >("v1/registration.requests.create", body, ONE_MAIL);
        return { kind: "created", invitation: invitationOf(invitation) };
      } catch (error) {
        return { kind: refusal(error) };
      }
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
  rpc: LegacyRpcClient,
  operation: Operation,
  body: Body<Operation>,
): Promise<DecisionOutcome> {
  try {
    await rpc.call<unknown>(operation, body);
    return "done";
  } catch (error) {
    return refusal(error);
  }
}

/**
 * The decision outcome of a refused call; rethrows anything else.
 */
function refusal(error: unknown): Exclude<DecisionOutcome, "done"> {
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
