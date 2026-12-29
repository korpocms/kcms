import type { RequestFailure } from "../../../../core/result/public-api/request-result";

/**
 * The person signed in with a session.
 */
export type User = {
  readonly displayName: string;
  readonly email: string;
};

/**
 * Who sends the requests of this browser: a user, or nobody without a
 * valid session, and the permission names they hold. The names control
 * what the UI shows, never what is allowed (ADR 027). The time zone is
 * the instance's, such as Europe/Berlin.
 */
export type Session = {
  readonly user: User | null;
  readonly permissions: readonly string[];
  readonly timeZone: string;
  /** How many requests the app may run at once (ADR 051). */
  readonly parallelRequests: number;
};

/**
 * How a login ended: signed in with a new session, rejected because the
 * address and password belong to no active account, refused for a
 * while after too many failures (ADR 030), or failed.
 */
export type LoginOutcome =
  | { readonly kind: "signed-in"; readonly session: Session }
  | { readonly kind: "invalid-credentials" }
  | { readonly kind: "throttled"; readonly retryAfterSeconds: number }
  | RequestFailure;
