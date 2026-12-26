/** The address of the app, which the router owns (ADR 002, ADR 050). */
const APP_PATH = "/app";

/**
 * Whether an href leads into the app, so the router shows it in place
 * instead of the browser loading the page. Public pages, /content/,
 * /feeds/, /dav/, and other sites load as pages.
 */
export function isInApp(href: string): boolean {
  return (
    href === APP_PATH ||
    href.startsWith(`${APP_PATH}/`) ||
    href.startsWith(`${APP_PATH}?`) ||
    href.startsWith(`${APP_PATH}#`)
  );
}

/**
 * How a press on a link of the design system moves: within the app
 * through the router, keeping what is loaded and running, such as
 * uploads; anywhere else as a page load.
 */
export function navigateWith(router: {
  navigate: (options: { href: string }) => unknown;
}): (href: string) => void {
  return (href) => {
    if (isInApp(href)) {
      void router.navigate({ href });
      return;
    }
    window.location.assign(href);
  };
}
