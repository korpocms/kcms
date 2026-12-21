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
 * How submitting a request ended: received, or refused as invalid.
 */
export type SubmitOutcome = "received" | "invalid";

/**
 * A member an account can be linked to.
 */
export type LinkableMember = {
  readonly id: string;
  readonly name: string;
};

/**
 * How a decision on a request ended: done, refused because an account has
 * the address, because the chosen member has an account, because the
 * caller lacks a permission, or for another reason.
 */
export type DecisionOutcome =
  | "done"
  | "email-taken"
  | "member-has-account"
  | "not-permitted"
  | "refused";
