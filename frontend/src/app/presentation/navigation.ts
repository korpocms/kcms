import { withKeyword } from "../../core/search-query/public-api/search-query";
import { glyphs } from "../../design-system/icons/glyphs.ts";
import type {
  OmnisearchKind,
  ResultTarget,
} from "../../features/omnisearch/presentation/entry/omnibox";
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
  | "/circulars"
  | "/dateiablage"
  | "/organizations"
  | "/fotos"
  | "/pages"
  | "/manage/members"
  | "/manage/semesters"
  | "/manage/organizations"
  | "/manage/distribution-lists"
  | "/manage/registrations"
  | "/manage/log"
  | "/manage/health"
  | "/configuration/statuses"
  | "/configuration/positions"
  | "/configuration/obligations"
  | "/configuration/users"
  | "/configuration/general";

/**
 * The permissions of the signed-in user that decide which pages the
 * navigation leads to; see AppUser in the router.
 */
export type NavigationUser = {
  readonly managesMembers: boolean;
  readonly editsMembers: boolean;
  readonly managesSemesters: boolean;
  readonly managesEvents: boolean;
  readonly sendsCirculars: boolean;
  readonly seesDistributionLists: boolean;
  readonly managesRegistrations: boolean;
  readonly managesGroupPermissions: boolean;
  readonly managesUsers: boolean;
  readonly administersUsers: boolean;
  readonly readsTechnicalLog: boolean;
  readonly readsHealth: boolean;
  readonly seesPhotos: boolean;
  readonly seesOrganizations: boolean;
  readonly managesOrganizations: boolean;
  readonly editsPages: boolean;
  readonly configures: Readonly<Record<string, boolean>>;
};

/** A page without an entry of its own that belongs to another entry. */
export type SubpagePath = "/chargieren/$slug";

/**
 * Whether the user may use a page, so the navigation leads there. The API
 * enforces the permissions; this only spares links to pages they cannot use.
 */
export function showsPage(user: NavigationUser, path: NavigationPath): boolean {
  switch (path) {
    case "/":
    case "/people":
    case "/events":
    case "/dateiablage":
      return true;
    case "/circulars":
      return user.sendsCirculars;
    case "/fotos":
      return user.seesPhotos;
    case "/organizations":
      return user.seesOrganizations;
    case "/pages":
      return user.editsPages;
    case "/manage/members":
      return user.managesMembers || user.editsMembers;
    case "/manage/semesters":
      return user.managesSemesters;
    case "/manage/organizations":
      return user.managesOrganizations;
    case "/manage/distribution-lists":
      return user.seesDistributionLists;
    case "/configuration/obligations":
      return user.managesEvents;
    case "/manage/registrations":
      return user.managesRegistrations;
    case "/manage/log":
      return user.readsTechnicalLog;
    case "/manage/health":
      return user.readsHealth;
    case "/configuration/statuses":
      return user.managesMembers || user.managesGroupPermissions;
    case "/configuration/positions":
      return user.managesSemesters || user.managesGroupPermissions;
    case "/configuration/users":
      return user.managesUsers || user.administersUsers;
    case "/configuration/general":
      return Object.values(user.configures).includes(true);
  }
}

/** The address of the app's start page. */
export const homeHref = "/app/";

/**
 * The address of the global search with a query over the page at here,
 * its path and address search, for the hint of a view whose query has a
 * part only the global search understands (PRD 011). The shell opens the
 * omnibox with the query of ?suche=… on that page, and closing it leaves
 * the page with its own query.
 */
export function globalSearchHrefOver(here: {
  readonly pathname: string;
  readonly searchStr: string;
}): (query: string) => string {
  return (query) => {
    const search = new URLSearchParams(here.searchStr);
    search.set("suche", query);
    const path = here.pathname.replace(/^\/app(?=\/|$)/, "");
    return `/app${path === "" ? "/" : path}?${search.toString()}`;
  };
}

/**
 * The address of a member's profile page.
 */
export function profileHref(memberId: string): string {
  return `/app/profile/${memberId}`;
}

/**
 * The address of a member's profile for a page that names members to users
 * who may not see them (PRD 016), or null for those.
 */
export function memberHrefFor(user: {
  readonly seesMembers: boolean;
}): ((memberId: string) => string) | null {
  return user.seesMembers ? profileHref : null;
}

/**
 * The address of a person opened on the people page, with the page's
 * query.
 */
/**
 * Where the back button of a profile leads: to the people, with the
 * person open beside the list again when the profile names one.
 */
export function profileBack(
  memberId: string | undefined,
  query: string,
): string {
  return memberId === undefined
    ? `/app/people${query === "" ? "" : `?q=${encodeURIComponent(query)}`}`
    : personHref(memberId, query);
}

export function personHref(memberId: string, query: string): string {
  const search = query === "" ? "" : `?q=${encodeURIComponent(query)}`;
  return `/app/people/${encodeURIComponent(memberId)}${search}`;
}

/**
 * The address of every entry of a request in the technical log: all
 * levels, every stored time, every channel.
 */
export function technicalLogHref(correlation: string): string {
  const search = new URLSearchParams({
    correlation,
    minLevel: "debug",
    range: "all",
  });
  return `/app/manage/log?${search.toString()}`;
}

/** The address of the page of a Chargiertermin. */
export function chargierenDateHref(slug: string): string {
  return `/app/chargieren/${encodeURIComponent(slug)}`;
}

/**
 * The address of a semester's page.
 */
export function semesterHref(semesterId: string): string {
  return `/app/semesters/${semesterId}`;
}

/**
 * The address of the table of every Charge and Amt with a query, for the
 * global search's "Alle anzeigen" (PRD 011). The table has no navigation
 * entry.
 */
export function chargenHref(query: string): string {
  return query === ""
    ? "/app/semesters/chargen"
    : `/app/semesters/chargen?q=${encodeURIComponent(query)}`;
}

/**
 * The address of a directory of the Dateiablage, or of its top for null.
 * The links load the page anew until design system links can use the
 * router.
 */
export function filesHref(directoryId: string | null): string {
  return directoryId === null
    ? "/app/dateiablage"
    : `/app/dateiablage/${encodeURIComponent(directoryId)}`;
}

/**
 * The page a result of the global search opens (PRD 011): a member their
 * record in the member administration for those who may use it, else
 * their profile; a semester and a Charge or Amt the semester's page; a
 * folder itself, and a file the folder it lies in.
 */
export function resultHref(target: ResultTarget, user: NavigationUser): string {
  switch (target.type) {
    case "member": {
      const id = target.id ?? target.memberId ?? "";
      return showsPage(user, "/manage/members")
        ? `/app/manage/members/${encodeURIComponent(id)}`
        : profileHref(encodeURIComponent(id));
    }
    case "semester":
    case "assignment":
      return semesterHref(
        encodeURIComponent(target.semesterId ?? target.id ?? ""),
      );
    case "directory":
      return filesHref(target.id);
    case "file":
      return filesHref(target.directoryId);
  }
}

/**
 * The view that lists every result of a kind for a query, the target of
 * "Alle anzeigen" in the global search (PRD 011), or null where the user
 * cannot use that view. Members lead to the member list, or to the people
 * page for users without it. Chargen und Ämter lead to their table, which
 * anyone who finds them may use.
 */
export function searchViewHref(
  kind: OmnisearchKind,
  query: string,
  user: NavigationUser,
  directoryId: string | null = null,
): string | null {
  const search = query === "" ? "" : `?q=${encodeURIComponent(query)}`;
  switch (kind) {
    case "member":
      return showsPage(user, "/manage/members")
        ? `/app/manage/members${search}`
        : `/app/people${search}`;
    case "semester":
      return showsPage(user, "/manage/semesters")
        ? `/app/manage/semesters${search}`
        : null;
    case "charge":
    case "office":
      return chargenHref(query);
    case "file":
      return filesSearchHref(query, directoryId);
  }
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

/** The menu button's name while requests are open; undefined otherwise. */
export function menuBadgeLabel(
  openRegistrations: number | undefined,
  label: (count: number) => string,
): string | undefined {
  return openRegistrations === undefined || openRegistrations === 0
    ? undefined
    : label(openRegistrations);
}

/**
 * The entries of the app's navigation. isCurrent tells whether an app
 * path, or with includingSubpages a page below it, is the page shown now.
 * The management holds what changes every semester, the configuration
 * what is set up once; each is a group that opens below its entry.
 * openRegistrations is the count of open registration requests the
 * management entry and the registrations show. shows tells whether the
 * user may use a page; a group without such a page is left out. The
 * entries at the top carry the icon of their area, the pages of a group
 * none. Every signed-in user sees the Dateiablage, which lists only
 * what they may read; the Korporationsverzeichnis follows it for those
 * who may see the organizations. The links
 * load the page anew until design system links can use the router.
 */
export function appNavigation(
  labels: {
    readonly home: string;
    readonly people: string;
    readonly events: string;
    readonly circulars: string;
    readonly files: string;
    readonly organizations: string;
    readonly photos: string;
    readonly pages: string;
    readonly manage: string;
    readonly manageOpen: (count: number) => string;
    readonly configure: string;
  },
  manageLabels: {
    readonly members: string;
    readonly semesters: string;
    readonly organizations: string;
    readonly distributionLists: string;
    readonly registrations: string;
    readonly registrationsOpen: (count: number) => string;
    readonly log: string;
    readonly health: string;
  },
  configureLabels: {
    readonly statuses: string;
    readonly positions: string;
    readonly obligations: string;
    readonly users: string;
    readonly general: string;
  },
  isCurrent: (
    path: NavigationPath | SubpagePath,
    includingSubpages: boolean,
  ) => boolean,
  openRegistrations: number | undefined,
  shows: (path: NavigationPath) => boolean,
): readonly (NavigationListItem | NavigationListGroup)[] {
  const page = (label: string, path: NavigationPath): NavigationListItem[] =>
    shows(path)
      ? [{ label, href: `/app${path}`, isCurrent: isCurrent(path, true) }]
      : [];
  const manageItems = [
    ...page(manageLabels.members, "/manage/members"),
    ...page(manageLabels.semesters, "/manage/semesters"),
    ...page(manageLabels.organizations, "/manage/organizations"),
    ...page(manageLabels.distributionLists, "/manage/distribution-lists"),
    ...page(manageLabels.registrations, "/manage/registrations").map((item) =>
      withBadge(item, openRegistrations, manageLabels.registrationsOpen),
    ),
    ...page(manageLabels.log, "/manage/log"),
    ...page(manageLabels.health, "/manage/health"),
  ];
  const configureItems = [
    ...page(configureLabels.general, "/configuration/general"),
    ...page(configureLabels.users, "/configuration/users"),
    ...page(configureLabels.statuses, "/configuration/statuses"),
    ...page(configureLabels.positions, "/configuration/positions"),
    ...page(configureLabels.obligations, "/configuration/obligations"),
  ];
  return [
    {
      label: labels.home,
      href: homeHref,
      glyph: glyphs.home,
      isCurrent: isCurrent("/", false),
    },
    {
      label: labels.people,
      href: "/app/people",
      glyph: glyphs.people,
      isCurrent: isCurrent("/people", true),
    },
    {
      label: labels.events,
      href: "/app/events",
      glyph: glyphs.calendar,
      // The Veranstaltungen lead to the Chargiertermine.
      isCurrent:
        isCurrent("/events", true) || isCurrent("/chargieren/$slug", true),
    },
    ...page(labels.photos, "/fotos").map((item) => ({
      ...item,
      glyph: glyphs.images,
    })),
    ...page(labels.circulars, "/circulars").map((item) => ({
      ...item,
      glyph: glyphs.mail,
    })),
    {
      label: labels.files,
      href: "/app/dateiablage",
      glyph: glyphs.folder,
      isCurrent: isCurrent("/dateiablage", true),
    },
    ...page(labels.organizations, "/organizations").map((item) => ({
      ...item,
      glyph: glyphs.handshake,
    })),
    ...page(labels.pages, "/pages").map((item) => ({
      ...item,
      glyph: glyphs.globe,
    })),
    ...(manageItems.length === 0
      ? []
      : [
          withBadge(
            {
              label: labels.manage,
              glyph: glyphs.briefcase,
              items: manageItems,
            },
            openRegistrations,
            labels.manageOpen,
          ),
        ]),
    ...(configureItems.length === 0
      ? []
      : [
          {
            label: labels.configure,
            glyph: glyphs.sliders,
            items: configureItems,
          },
        ]),
  ];
}

/**
 * The Dateiablage for a query of the global search: the folder its ordner:
 * names, as the search answered it, or the top, with the rest of the
 * query, since the Dateiablage always searches the open folder.
 */
export function filesSearchHref(
  query: string,
  directoryId: string | null,
): string {
  const rest = withKeyword(query, "folder", null).trim();
  return `${filesHref(directoryId)}${rest === "" ? "" : `?q=${encodeURIComponent(rest)}`}`;
}
