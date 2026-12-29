import type { RpcClient } from "../../../../core/network/public-api/rpc-client";
import type {
  RequestFailure,
  RequestResult,
} from "../../../../core/result/public-api/request-result";
import { createRegistrationAssembly } from "../internal/assembly/registration-assembly";

/**
 * The Registration feature for the rest of the frontend: sending a
 * request from the login page, deciding on pending requests, and
 * restoring archived ones. A plain
 * object; app/composition creates it and passes it to the feature's
 * screens through RegistrationFacadeProvider. A read runs until its
 * signal cancels it.
 */
export type RegistrationFacade = {
  /** Sends a request; every visitor may. */
  submit(draft: RegistrationDraft): Promise<RegistrationSubmitResult>;
  /**
   * The open requests, oldest first, or with archived the archived ones,
   * most recently archived first; needs registration.requests.manage.
   */
  requests(
    archived: boolean,
    signal: AbortSignal,
  ): Promise<RequestResult<readonly RegistrationRequest[]>>;
  /**
   * The members an account can be linked to, and whether accepting a
   * request mails the invitation now; "not-permitted" without the
   * permission to handle requests, so only a new member can be chosen.
   */
  memberChoices(
    signal: AbortSignal,
  ): Promise<RequestResult<RegistrationMemberChoices | "not-permitted">>;
  /**
   * Creates an account from the request with a new member, if memberId is
   * null, or linked to that member, then mails the account its
   * activation link. A new member needs its first status; a link ignores
   * it. The permission to handle requests covers all steps.
   */
  create(
    id: string,
    memberId: string | null,
    status?: RegistrationNewMemberStatus,
  ): Promise<RegistrationCreationResult>;
  /** Puts the request aside without creating anything. */
  archive(id: string): Promise<RegistrationDecisionResult>;
  /** Opens an archived request again, so it can be decided on. */
  restore(id: string): Promise<RegistrationDecisionResult>;
};

/**
 * What a visitor sends. website is the honeypot, which people leave
 * empty.
 */
export type RegistrationDraft = {
  readonly email: string;
  readonly firstName: string;
  readonly lastName: string;
  /** As YYYY-MM-DD. */
  readonly birthday: string;
  readonly website: string;
};

/**
 * A request, open or archived, as the request administration shows it.
 */
export type RegistrationRequest = {
  readonly id: string;
  readonly email: string;
  readonly firstName: string;
  readonly lastName: string;
  /** As YYYY-MM-DD. */
  readonly birthday: string;
  /** As an ISO 8601 time. */
  readonly submittedAt: string;
  /** As an ISO 8601 time, or null while it is open. */
  readonly archivedAt: string | null;
};

/**
 * A member an account can be linked to.
 */
export type RegistrationLinkableMember = {
  readonly id: string;
  readonly name: string;
};

/**
 * Why an invitation was not mailed: the instance has no main address,
 * mail is not configured, the mail server did not take it, or no link
 * could be issued.
 */
export type RegistrationInvitationProblem =
  | "main-address-missing"
  | "mail-not-configured"
  | "not-delivered"
  | "not-issued";

/**
 * Whether accepting a request mails the invitation now, and if not, why.
 */
export type RegistrationInvitationMail =
  | { readonly kind: "available" }
  | {
      readonly kind: "unavailable";
      readonly reason: "main-address-missing" | "mail-not-configured";
    };

/**
 * A status a new member can start with.
 */
export type RegistrationStatusOption = {
  readonly id: string;
  readonly name: string;
};

/**
 * The status a new member has from a date on, in the form YYYY-MM-DD.
 */
export type RegistrationNewMemberStatus = {
  readonly statusId: string;
  readonly since: string;
};

/**
 * The members an account can be linked to, the statuses a new member
 * can start with, and whether accepting a request mails the invitation
 * now.
 */
export type RegistrationMemberChoices = {
  readonly members: readonly RegistrationLinkableMember[];
  readonly statuses: readonly RegistrationStatusOption[];
  readonly invitationMail: RegistrationInvitationMail;
};

/**
 * What became of the invitation of a new account: mailed, or not mailed
 * with the reason and the link, which only those who hold
 * access.passwordLinks.issue get. The link is shown this once.
 */
export type RegistrationInvitation =
  | { readonly kind: "sent"; readonly expiresAt: Date }
  | {
      readonly kind: "not-sent";
      readonly reason: RegistrationInvitationProblem;
      readonly link: {
        readonly url: string;
        readonly expiresAt: Date;
      } | null;
    };

/**
 * How creating an account ended: created, with what became of its
 * invitation, or refused or failed like any decision. It may carry the
 * link of the invitation, so do not cache it.
 */
export type RegistrationCreationResult =
  | { readonly kind: "created"; readonly invitation: RegistrationInvitation }
  | Exclude<RegistrationDecisionResult, { readonly kind: "done" }>;

/**
 * How sending a request ended: received, refused as invalid, or failed.
 */
export type RegistrationSubmitResult =
  | { readonly kind: "received" }
  | { readonly kind: "invalid" }
  | RequestFailure;

/**
 * How a decision ended: done, refused because an account has the
 * address, because the chosen member has an account, because the caller
 * lacks a permission, or for another reason, or failed.
 */
export type RegistrationDecisionResult =
  | { readonly kind: "done" }
  | { readonly kind: "email-taken" }
  | { readonly kind: "member-has-account" }
  | { readonly kind: "not-permitted" }
  | { readonly kind: "refused" }
  | RequestFailure;

/**
 * Creates the facade on the API client of the installation.
 */
export function createRegistrationFacade(rpc: RpcClient): RegistrationFacade {
  const assembly = createRegistrationAssembly(rpc);
  return {
    submit(draft) {
      return assembly.registrationService().submit(draft);
    },
    requests(archived, signal) {
      return assembly.registrationService().requests(archived, signal);
    },
    memberChoices(signal) {
      return assembly.registrationService().memberChoices(signal);
    },
    create(id, memberId, status) {
      return assembly.registrationService().create(id, memberId, status);
    },
    archive(id) {
      return assembly.registrationService().archive(id);
    },
    restore(id) {
      return assembly.registrationService().restore(id);
    },
  };
}
