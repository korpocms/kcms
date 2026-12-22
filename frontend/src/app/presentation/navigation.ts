import type { NavigationListItem } from "../../design-system/organisms/navigation-list/org-navigation-list.tsx";

/**
 * The paths of the app's own pages that the navigation leads to, relative
 * to /app/.
 */
export type NavigationPath =
  | "/"
  | "/profile"
  | "/members"
  | "/manage"
  | "/settings";

/**
 * The address of a member's profile page.
 */
export function profileHref(memberId: string): string {
  return `/app/profile/${memberId}`;
}

/**
 * The entry with a count of open items, named for assistive technology by
 * badgeLabel. The count is left out while it is unknown.
 */
export function withBadge(
  item: NavigationListItem,
  count: number | undefined,
  badgeLabel: (count: number) => string,
): NavigationListItem {
  return count === undefined
    ? item
    : { ...item, badge: count, badgeLabel: badgeLabel(count) };
}

/**
 * The entries of the app's navigation: the app's own, then those of
 * plugins, which the backend filtered by permission (ADR 012). isCurrent
 * tells whether an app path, or with includingSubpages a page below it,
 * is the page shown now. openRegistrations is the count of open
 * registration requests the management entry shows. The links load the
 * page anew until design system links can use the router.
 */
export function appNavigation(
  labels: {
    readonly home: string;
    readonly profile: string;
    readonly members: string;
    readonly manage: string;
    readonly manageOpen: (count: number) => string;
    readonly settings: string;
  },
  isCurrent: (path: NavigationPath, includingSubpages: boolean) => boolean,
  plugins: {
    readonly entries: readonly {
      readonly label: string;
      readonly path: string;
    }[];
    readonly currentPath: string;
  },
  openRegistrations: number | undefined,
): readonly NavigationListItem[] {
  return [
    { label: labels.home, href: "/app/", isCurrent: isCurrent("/", false) },
    {
      label: labels.profile,
      href: "/app/profile",
      isCurrent: isCurrent("/profile", false),
    },
    {
      label: labels.members,
      href: "/app/members",
      isCurrent: isCurrent("/members", false),
    },
    withBadge(
      {
        label: labels.manage,
        href: "/app/manage/members",
        isCurrent: isCurrent("/manage", true),
      },
      openRegistrations,
      labels.manageOpen,
    ),
    {
      label: labels.settings,
      href: "/app/settings",
      isCurrent: isCurrent("/settings", false),
    },
    ...plugins.entries.map((entry) => ({
      label: entry.label,
      href: `/app${entry.path}`,
      isCurrent:
        plugins.currentPath === entry.path ||
        plugins.currentPath.startsWith(`${entry.path}/`),
    })),
  ];
}
