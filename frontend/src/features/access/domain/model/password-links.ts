import type { LinkMailProblem } from "./accounts";
import type { Session } from "./session";

/**
 * What a password link is for: activation sets the first password of an
 * account, reset replaces the password it has (ADR 030).
 */
export type PasswordLinkKind = "activation" | "reset";

/**
 * How an issued link reaches the account holder: by e-mail, or shown
 * once to the one who issued it.
 */
export type LinkDelivery = "mail" | "show";

/**
 * A link to pass on: its absolute address and when it stops working.
 */
export type PassableLink = {
  readonly url: string;
  readonly expiresAt: Date;
};

/**
 * How issuing a password link ended: shown with its absolute address,
 * mailed, issued but its mail failed, so it is shown instead, refused
 * because links cannot be mailed now, or refused because the account no
 * longer exists.
 */
export type LinkIssueOutcome =
  | {
      readonly kind: "shown";
      readonly linkKind: PasswordLinkKind;
      readonly url: string;
      readonly expiresAt: Date;
    }
  | {
      readonly kind: "mailed";
      readonly linkKind: PasswordLinkKind;
      readonly expiresAt: Date;
    }
  | {
      readonly kind: "mail-failed";
      readonly linkKind: PasswordLinkKind;
      readonly reason: LinkMailProblem;
      readonly url: string;
      readonly expiresAt: Date;
    }
  | { readonly kind: "mail-unavailable" }
  | { readonly kind: "unknown-account" };

/**
 * How sending an invitation ended: mailed, failed after its link was
 * issued, or not mailed because links cannot be mailed now. A failed or
 * unavailable invitation carries its link only for those who may see
 * links. It is refused for accounts with a password, blocked accounts,
 * and accounts that no longer exist.
 */
export type InvitationOutcome =
  | { readonly kind: "sent"; readonly expiresAt: Date }
  | {
      readonly kind: "failed" | "unavailable";
      readonly reason: LinkMailProblem;
      readonly link: PassableLink | null;
    }
  | { readonly kind: "has-password" }
  | { readonly kind: "blocked" }
  | { readonly kind: "unknown-account" };

/**
 * Whether a password link can be used, and for which account. Unknown,
 * expired, used, and replaced links are not told apart.
 */
export type LinkCheck =
  | {
      readonly kind: "valid";
      readonly linkKind: PasswordLinkKind;
      readonly displayName: string;
      readonly email: string;
    }
  | { readonly kind: "invalid" };

/**
 * How setting a password with a link ended: signed in with a new
 * session, the link is no longer valid, or the password breaks a rule.
 */
export type LinkUseOutcome =
  | { readonly kind: "signed-in"; readonly session: Session }
  | { readonly kind: "invalid-link" }
  | { readonly kind: "password-rejected" };

/**
 * How asking for a reset link ended: requested, which says nothing about
 * whether the address belongs to an account (ADR 030), refused because
 * links cannot be mailed now, or refused for retryAfterSeconds after too
 * many requests from this client.
 */
export type ResetRequestOutcome =
  | { readonly kind: "requested" }
  | { readonly kind: "unavailable" }
  | { readonly kind: "throttled"; readonly retryAfterSeconds: number };
