/**
 * The person signed in with a session.
 */
export type AccessUser = {
  readonly displayName: string;
  readonly email: string;
};

/**
 * Who uses the app: a user, or null without a valid session, and the
 * permission names they hold, first-party or opaque plugin names. The
 * names control what the UI shows, never what is allowed (ADR 027).
 */
export type AccessSession = {
  readonly user: AccessUser | null;
  readonly permissions: readonly string[];
};

/**
 * How a login ended: signed in, rejected because the address and password
 * belong to no active account, or refused for retryAfterSeconds after too
 * many failures (ADR 030). Other failures reject the promise.
 */
export type LoginResult =
  | { readonly kind: "signed-in"; readonly session: AccessSession }
  | { readonly kind: "invalid-credentials" }
  | { readonly kind: "throttled"; readonly retryAfterSeconds: number };
