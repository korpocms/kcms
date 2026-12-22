import type {
  NavigationListGroup,
  NavigationListItem,
} from "../../design-system/organisms/navigation-list/org-navigation-list.tsx";

/**
 * The paths of the app's own pages that the navigation leads to, relative
 * to /app/.
 */
export type NavigationPath =
  | "/"
  | "/profile"
  | "/people"
  | "/events"
  | "/manage/members"
  | "/manage/statuses"
  | "/manage/semesters"
  | "/manage/positions"
  | "/manage/events"
  | "/manage/obligations"
  | "/manage/users"
  | "/manage/registrations"
  | "/manage/configuration"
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
export function withBadge<
  Entry extends NavigationListItem | NavigationListGroup,
>(
  item: Entry,
  count: number | undefined,
  badgeLabel: (count: number) => string,
): Entry {
  return count === undefined
    ? item
    : { ...item, badge: count, badgeLabel: badgeLabel(count) };
}

/**
 * The entries of the app's navigation. isCurrent tells whether an app
 * path, or with includingSubpages a page below it, is the page shown now.
 * The management pages sit in a group that opens below its entry.
 * openRegistrations is the count of open registration requests the
 * management entry and the registrations show. managesEvents adds the
 * events and their Verbindlichkeiten. The configuration shows only for
 * users who may change at least one of its sections. The links load the
 * page anew until design system links can use the router.
 */
export function appNavigation(
  labels: {
    readonly home: string;
    readonly profile: string;
    readonly people: string;
    readonly events: string;
    readonly manage: string;
    readonly manageOpen: (count: number) => string;
    readonly settings: string;
  },
  manageLabels: {
    readonly members: string;
    readonly statuses: string;
    readonly semesters: string;
    readonly positions: string;
    readonly events: string;
    readonly obligations: string;
    readonly users: string;
    readonly registrations: string;
    readonly registrationsOpen: (count: number) => string;
    readonly configuration: string;
  },
  isCurrent: (path: NavigationPath, includingSubpages: boolean) => boolean,
  openRegistrations: number | undefined,
  managesEvents: boolean,
  showsConfiguration: boolean,
): readonly (NavigationListItem | NavigationListGroup)[] {
  const page = (label: string, path: NavigationPath): NavigationListItem => ({
    label,
    href: `/app${path}`,
    isCurrent: isCurrent(path, true),
  });
  return [
    { label: labels.home, href: "/app/", isCurrent: isCurrent("/", false) },
    {
      label: labels.profile,
      href: "/app/profile",
      isCurrent: isCurrent("/profile", false),
    },
    {
      label: labels.people,
      href: "/app/people",
      isCurrent: isCurrent("/people", false),
    },
    {
      label: labels.events,
      href: "/app/events",
      isCurrent: isCurrent("/events", true),
    },
    withBadge(
      {
        label: labels.manage,
        items: [
          page(manageLabels.members, "/manage/members"),
          page(manageLabels.statuses, "/manage/statuses"),
          page(manageLabels.semesters, "/manage/semesters"),
          page(manageLabels.positions, "/manage/positions"),
          ...(managesEvents
            ? [
                page(manageLabels.events, "/manage/events"),
                page(manageLabels.obligations, "/manage/obligations"),
              ]
            : []),
          page(manageLabels.users, "/manage/users"),
          withBadge(
            page(manageLabels.registrations, "/manage/registrations"),
            openRegistrations,
            manageLabels.registrationsOpen,
          ),
          ...(showsConfiguration
            ? [page(manageLabels.configuration, "/manage/configuration")]
            : []),
        ],
      },
      openRegistrations,
      labels.manageOpen,
    ),
    {
      label: labels.settings,
      href: "/app/settings",
      isCurrent: isCurrent("/settings", false),
    },
  ];
}
