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
  | "/people"
  | "/events"
  | "/manage/members"
  | "/manage/semesters"
  | "/manage/events"
  | "/manage/registrations"
  | "/manage/log"
  | "/configuration/statuses"
  | "/configuration/positions"
  | "/configuration/obligations"
  | "/configuration/users"
  | "/configuration/general";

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
 * The management holds what changes every semester, the configuration
 * what is set up once; each is a group that opens below its entry.
 * openRegistrations is the count of open registration requests the
 * management entry and the registrations show. managesEvents adds the
 * events and their Verbindlichkeiten. readsTechnicalLog adds the
 * technical log to the management. The general configuration shows
 * only for users who may change at least one of its sections. The links
 * load the page anew until design system links can use the router.
 */
export function appNavigation(
  labels: {
    readonly home: string;
    readonly people: string;
    readonly events: string;
    readonly manage: string;
    readonly manageOpen: (count: number) => string;
    readonly configure: string;
  },
  manageLabels: {
    readonly members: string;
    readonly semesters: string;
    readonly events: string;
    readonly registrations: string;
    readonly registrationsOpen: (count: number) => string;
    readonly log: string;
  },
  configureLabels: {
    readonly statuses: string;
    readonly positions: string;
    readonly obligations: string;
    readonly users: string;
    readonly general: string;
  },
  isCurrent: (path: NavigationPath, includingSubpages: boolean) => boolean,
  openRegistrations: number | undefined,
  managesEvents: boolean,
  readsTechnicalLog: boolean,
  showsGeneralConfiguration: boolean,
): readonly (NavigationListItem | NavigationListGroup)[] {
  const page = (label: string, path: NavigationPath): NavigationListItem => ({
    label,
    href: `/app${path}`,
    isCurrent: isCurrent(path, true),
  });
  return [
    { label: labels.home, href: "/app/", isCurrent: isCurrent("/", false) },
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
          page(manageLabels.semesters, "/manage/semesters"),
          ...(managesEvents
            ? [page(manageLabels.events, "/manage/events")]
            : []),
          withBadge(
            page(manageLabels.registrations, "/manage/registrations"),
            openRegistrations,
            manageLabels.registrationsOpen,
          ),
          ...(readsTechnicalLog ? [page(manageLabels.log, "/manage/log")] : []),
        ],
      },
      openRegistrations,
      labels.manageOpen,
    ),
    {
      label: labels.configure,
      items: [
        page(configureLabels.statuses, "/configuration/statuses"),
        page(configureLabels.positions, "/configuration/positions"),
        ...(managesEvents
          ? [page(configureLabels.obligations, "/configuration/obligations")]
          : []),
        page(configureLabels.users, "/configuration/users"),
        ...(showsGeneralConfiguration
          ? [page(configureLabels.general, "/configuration/general")]
          : []),
      ],
    },
  ];
}
