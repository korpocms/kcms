/** The link in index.html to the colours of the installation (ADR 034). */
const LINK = "link#kcms-theme";

/**
 * Loads the style sheet with the colours of the installation again, for
 * the page that has just changed them. The old one stays until the new
 * one has loaded, so the page never shows the default colours in
 * between, and it stays for good if loading fails. Where no page links
 * the style sheet, such as in Storybook, nothing happens.
 */
export function reloadThemeStylesheet(): void {
  const current = [...document.querySelectorAll<HTMLLinkElement>(LINK)].at(-1);
  if (current === undefined) {
    return;
  }
  const next = current.cloneNode() as HTMLLinkElement;
  // A new address, because a browser may reuse the style sheet the page
  // already holds for the old one. The server ignores the query.
  const address = new URL(current.href);
  address.searchParams.set("changed", String(Date.now()));
  next.href = address.href;
  next.addEventListener("load", () => {
    for (const link of document.querySelectorAll(LINK)) {
      if (link === next) {
        break;
      }
      link.remove();
    }
  });
  next.addEventListener("error", () => next.remove());
  current.after(next);
}
