/** The token taken from the address, kept for renders after the first. */
let taken = "";

/**
 * The token of a password link: the fragment of the address the link
 * opened (ADR 030). It is removed from the address at once, so it stays
 * out of the browser history, bookmarks, and screenshots; later calls,
 * such as the second render of strict mode, return the token taken
 * before.
 */
export function takeLinkToken(): string {
  const fragment = window.location.hash.slice(1);
  if (fragment !== "") {
    taken = fragment;
    window.history.replaceState(
      window.history.state,
      "",
      window.location.pathname + window.location.search,
    );
  }
  return taken;
}
