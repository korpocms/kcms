import type { RequestFailure } from "../../../../core/result/public-api/request-result";

/**
 * An account as the user administration shows it.
 */
export type Account = {
  readonly id: string;
  readonly email: string;
  readonly displayName: string;
  readonly administrator: boolean;
  readonly blocked: boolean;
  readonly hasPassword: boolean;
  /** The groups it belongs to, ordered by display name. */
  readonly groups: readonly {
    readonly reference: string;
    readonly displayName: string;
    /** What the group stands for, such as a status, as display text. */
    readonly kind: string;
  }[];
  /** The names of every permission it holds, ordered by name. */
  readonly permissions: readonly string[];
  /** Whether the caller may change its administration and block: never their own. */
  readonly canAdminister: boolean;
};

/**
 * How a change of an account ended: done, refused because it is the last
 * active administrator or has no member, refused for another reason, or
 * failed.
 */
export type AccountChangeOutcome =
  | { readonly kind: "done" }
  | { readonly kind: "last-administrator" }
  | { readonly kind: "no-member" }
  | { readonly kind: "refused" }
  | RequestFailure;

/**
 * Why a password link was not mailed (ADR 030): the instance lacks its
 * main address or a mail server, which an administrator sets up, or the
 * mail server could not be reached or refused the mail.
 */
export type LinkMailProblem =
  | "main-address-missing"
  | "mail-not-configured"
  | "not-delivered";

/**
 * Whether password links can be mailed now, and if not, why.
 */
export type LinkMail =
  | { readonly kind: "available" }
  | {
      readonly kind: "unavailable";
      readonly reason: Exclude<LinkMailProblem, "not-delivered">;
    };

/**
 * The accounts, and whether links to them can be mailed now.
 */
export type AccountDirectory = {
  readonly accounts: readonly Account[];
  readonly linkMail: LinkMail;
};
