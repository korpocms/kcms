import { isInApp } from "./in-app-navigation";

/** The address of the overview. */
const OVERVIEW = "/app/";

/** Only resolves paths; never requested. */
const BASE = "https://kcms.invalid";

/**
 * The address to return to after the login: a path of this site from its
 * root, such as /app/people or /haus?view=preview (ADR 021). Anything
 * that could lead to another site, or back to the login, is refused, so a
 * link cannot send the user elsewhere after signing in. Browsers read a
 * backslash as a slash and drop tabs and line breaks, so both are refused
 * rather than interpreted.
 */
export function returnAddress(next: unknown): string | undefined {
  if (
    typeof next !== "string" ||
    !/^\/(?!\/)/.test(next) ||
    /[\\\p{Cc}]/u.test(next) ||
    !URL.canParse(next, BASE)
  ) {
    return undefined;
  }
  // Resolves dots, such as /app/../app/login and /.//example.org.
  const { origin, pathname } = new URL(next, BASE);
  return origin !== BASE ||
    pathname.startsWith("//") ||
    /^\/app\/login(?:\/|$)/.test(pathname)
    ? undefined
    : next;
}

/**
 * The return address of a page of the app, whose own address is relative
 * to /app/.
 */
export function appReturnAddress(href: string): string {
  return `/app${href}`;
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
 * or the overview. Only the app itself is within the router; a public
 * page loads as a page. It checks next itself, because the router also
 * passes on search parameters that the validation of a route left out.
 */
export function afterLogin(next: unknown): {
  readonly href: string;
  readonly reloadDocument: boolean;
} {
  const href = returnAddress(next) ?? OVERVIEW;
  return { href, reloadDocument: !isInApp(href) };
}
