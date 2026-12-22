/**
 * The address to return to after the login, relative to /app/. Only
 * addresses of this app are accepted, so a link cannot send the user to
 * another site after signing in.
 */
export function returnAddress(next: unknown): string | undefined {
  return typeof next === "string" &&
    next.startsWith("/") &&
    !next.startsWith("//") &&
    !next.startsWith("/login")
    ? next
    : undefined;
}

/**
 * Why no page is at an address: it does not exist, or, for a visitor who
 * is not logged in, it may exist but be visible only to members.
 */
export type NotFoundReason = "not-found" | "not-found-signed-out";

/**
 * The reason a not-found answer carries, by default plain not-found.
 */
export function notFoundReason(data: unknown): NotFoundReason {
  return data === "signed-out" ? "not-found-signed-out" : "not-found";
}

/**
 * Where the login leads once signed in: the address it was opened for,
 * or the overview.
 */
export function afterLogin(next: string | undefined): string {
  return next ?? "/";
}
