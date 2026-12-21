import type { NavigationListItem } from "../../design-system/organisms/navigation-list/org-navigation-list.tsx";

/**
 * The paths of the app's own pages that the navigation leads to, relative
 * to /app/.
 */
export type NavigationPath = "/";

/**
 * The entries of the app's navigation: the app's own, then those of
 * plugins, which the backend filtered by permission (ADR 012). isCurrent
 * tells whether an app path is the page shown now. The links load the
 * page anew until design system links can use the router.
 */
export function appNavigation(
  labels: { readonly home: string },
  isCurrent: (path: NavigationPath) => boolean,
  plugins: {
    readonly entries: readonly {
      readonly label: string;
      readonly path: string;
    }[];
    readonly currentPath: string;
  },
): readonly NavigationListItem[] {
  return [
    { label: labels.home, href: "/app/", isCurrent: isCurrent("/") },
    ...plugins.entries.map((entry) => ({
      label: entry.label,
      href: `/app${entry.path}`,
      isCurrent:
        plugins.currentPath === entry.path ||
        plugins.currentPath.startsWith(`${entry.path}/`),
    })),
  ];
}
