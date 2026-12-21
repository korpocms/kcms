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
 * what the UI shows, never what is allowed (ADR 027).
 */
export type Session = {
  readonly user: User | null;
  readonly permissions: readonly string[];
};

/**
 * How a login ended: signed in with a new session, rejected because the
 * address and password belong to no active account, or refused for a
 * while after too many failures (ADR 030).
 */
export type LoginOutcome =
  | { readonly kind: "signed-in"; readonly session: Session }
  | { readonly kind: "invalid-credentials" }
  | { readonly kind: "throttled"; readonly retryAfterSeconds: number };
