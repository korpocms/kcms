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
 * How issuing a password link ended: shown with its absolute address,
 * mailed, refused because the installation cannot send e-mail, or
 * refused because the account no longer exists.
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
  | { readonly kind: "mail-unavailable" }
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
