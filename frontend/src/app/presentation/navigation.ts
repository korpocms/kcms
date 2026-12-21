import type { NavigationListItem } from "@kcms/ui/organisms/navigation-list/org-navigation-list.tsx";

/**
 * The paths of the app's own pages that the navigation leads to, relative
 * to /app/.
 */
export type NavigationPath = "/";

/**
 * The entries of the app's navigation. isCurrent tells whether a path is
 * the page shown now. Plugins add their entries later (ADR 012). The links
 * load the page anew until @kcms/ui links can use the router.
 */
export function appNavigation(
  labels: { readonly home: string },
  isCurrent: (path: NavigationPath) => boolean,
): readonly NavigationListItem[] {
  return [{ label: labels.home, href: "/app/", isCurrent: isCurrent("/") }];
}
