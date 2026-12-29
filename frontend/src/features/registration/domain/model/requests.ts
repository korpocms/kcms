import type { RequestFailure } from "../../../../core/result/public-api/request-result";

/**
 * A registration request, open or archived.
 */
export type RequestRecord = {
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
 * What a visitor sends. website is the honeypot, which people leave
 * empty.
 */
export type RequestDraft = {
  readonly email: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly birthday: string;
  readonly website: string;
};

/**
 * How submitting a request ended: received, refused as invalid, or
 * failed.
 */
export type SubmitOutcome =
  | { readonly kind: "received" }
  | { readonly kind: "invalid" }
  | RequestFailure;

/**
 * A member an account can be linked to.
 */
export type LinkableMember = {
  readonly id: string;
  readonly name: string;
};

/**
 * Why an invitation was not mailed: the instance has no main address,
 * mail is not configured, the mail server did not take it, or no link
 * could be issued.
 */
export type InvitationProblem =
  | "main-address-missing"
  | "mail-not-configured"
  | "not-delivered"
  | "not-issued";

/**
 * Whether accepting a request mails the invitation now, and if not, why.
 */
export type InvitationMail =
  | { readonly kind: "available" }
  | {
      readonly kind: "unavailable";
      readonly reason: "main-address-missing" | "mail-not-configured";
    };

/**
 * A status a new member can start with.
 */
export type StatusOption = {
  readonly id: string;
  readonly name: string;
};

/**
 * The status a new member has from a date on, in the form YYYY-MM-DD.
 */
export type NewMemberStatus = {
  readonly statusId: string;
  readonly since: string;
};

/**
 * The members an account can be linked to, the statuses a new member
 * can start with, and whether accepting a request mails the invitation
 * now.
 */
export type MemberChoices = {
  readonly members: readonly LinkableMember[];
  readonly statuses: readonly StatusOption[];
  readonly invitationMail: InvitationMail;
};

/**
 * What became of the invitation of a new account: mailed, or not mailed
 * with the reason and the link, which only those who may see links get.
 */
export type Invitation =
  | { readonly kind: "sent"; readonly expiresAt: Date }
  | {
      readonly kind: "not-sent";
      readonly reason: InvitationProblem;
      readonly link: {
        readonly url: string;
        readonly expiresAt: Date;
      } | null;
    };

/**
 * How creating an account from a request ended: created, with what
 * became of its invitation, or refused or failed like any decision.
 */
export type CreationOutcome =
  | { readonly kind: "created"; readonly invitation: Invitation }
  | Exclude<DecisionOutcome, { readonly kind: "done" }>;

/**
 * How a decision on a request ended: done, refused because an account has
 * the address, because the chosen member has an account, because the
 * caller lacks a permission, or for another reason, or failed.
 */
export type DecisionOutcome =
  | { readonly kind: "done" }
  | { readonly kind: "email-taken" }
  | { readonly kind: "member-has-account" }
  | { readonly kind: "not-permitted" }
  | { readonly kind: "refused" }
  | RequestFailure;
