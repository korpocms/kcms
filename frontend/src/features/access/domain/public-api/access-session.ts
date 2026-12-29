import type { RequestFailure } from "../../../../core/result/public-api/request-result";

/**
 * The person signed in with a session.
 */
export type AccessUser = {
  readonly displayName: string;
  readonly email: string;
};

/**
 * Who uses the app: a user, or null without a valid session, and the
 * permission names they hold. The names control what the UI shows, never
 * what is allowed (ADR 027). The time zone is the instance's IANA name,
 * such as Europe/Berlin, in which dates are days (ADR 042).
 */
export type AccessSession = {
  readonly user: AccessUser | null;
  readonly permissions: readonly string[];
  readonly timeZone: string;
  /** How many requests the app may run at once (ADR 051). */
  readonly parallelRequests: number;
};

/**
 * How a login ended: signed in, rejected because the address and password
 * belong to no active account, refused for retryAfterSeconds after too
 * many failures (ADR 030), or failed.
 */
export type LoginResult =
  | { readonly kind: "signed-in"; readonly session: AccessSession }
  | { readonly kind: "invalid-credentials" }
  | { readonly kind: "throttled"; readonly retryAfterSeconds: number }
  | RequestFailure;
