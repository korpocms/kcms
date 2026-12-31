import {
  createRootRouteWithContext,
  createRoute,
  createRouter,
  notFound,
  redirect,
} from "@tanstack/react-router";
import { validateLogSearch } from "../../features/activity/presentation/entry/log-search";
import { validateHealthSearch } from "../../features/system/presentation/entry/health-search";
import { afterLogin, appReturnAddress, returnAddress } from "./addresses";
import { validateQuerySearch } from "./query-search";
import type { ColorSchemeStore } from "./color-scheme";
import type { EventsFilterStore } from "./events-filter";
import { ChargenRoute } from "./chargen-route";
import { ChargierenDateRoute } from "./chargieren-route";
import { CircularsRoute } from "./circulars-route";
import { DirectoryRoute } from "./directory-route";
import { ErrorRoute } from "./error-route";
import { EventRoute, EventsRoute } from "./events-routes";
import { FilesRoute } from "./files-route";
import {
  PageEditorRoute,
  PagesNavigationRoute,
  PagesRoute,
  PagesSettingsRoute,
} from "./pages-route";
import { OrganizationRoute, OrganizationsRoute } from "./organizations-route";
import { PhotosAlbumRoute, PhotosRoute } from "./photos-route";
import { ForgotPasswordRoute } from "./forgot-password-route";
import { HomeRoute } from "./home-route";
import { validateHomeSearch } from "./use-home-overview";
import { LoginRoute } from "./login-route";
import {
  ConfigurationGeneralRoute,
  ManageDistributionListsRoute,
  ManageMembersRoute,
  ManageObligationsRoute,
  ManagePositionsRoute,
  ManageRegistrationsRoute,
  ManageOrganizationColoursRoute,
  ManageOrganizationsRoute,
  ManageSemestersRoute,
  ManageStatusesRoute,
  ManageUsersRoute,
} from "./manage-routes";
import { validateGlobalSearch } from "./global-search";
import { systemStartPath } from "./navigation";
import { NotFoundRoute } from "./not-found-route";
import { PasswordRoute } from "./password-route";
import { ProfileRoute } from "./profile-route";
import { RegisterRoute } from "./register-route";
import { SettingsRoute } from "./settings-route";
import { validateSemesterSearch } from "./semester-origin";
import { SemesterRoute } from "./semester-route";
import { SetupRoute } from "./setup-route";
import { ShellRoute } from "./shell-route";
import {
  SystemHealthRoute,
  SystemLogRoute,
  SystemUpdatesRoute,
} from "./system-routes";
import type { TransferNoticeStore } from "./transfer-notice";

/**
 * The signed-in user as the app's pages show them.
 */
export type AppUser = {
  readonly displayName: string;
  /**
   * The instance's time zone from the session, such as Europe/Berlin, in
   * which search queries read dates (ADR 042).
   */
  readonly timeZone: string;
  /** Whether they may see members and their profiles: members.view. */
  readonly seesMembers: boolean;
  /** Whether they may change members and their statuses. */
  readonly managesMembers: boolean;
  /** Whether they may create members or record status changes. */
  readonly editsMembers: boolean;
  /** Whether they may change semesters and Funktionen or discharge Chargen. */
  readonly managesSemesters: boolean;
  /** Whether they may open the user administration. */
  readonly managesUsers: boolean;
  /** Whether they may see the registration requests, so their count is loaded. */
  readonly managesRegistrations: boolean;
  /** Whether they may change the permissions of statuses and positions. */
  readonly managesGroupPermissions: boolean;
  /** Whether they may block accounts and grant administration. */
  readonly administersUsers: boolean;
  /** Whether they may change events and Verbindlichkeiten. */
  readonly managesEvents: boolean;
  /** Whether they may see Chargiertermine: chargieren.view. */
  readonly seesChargieren: boolean;
  /** Whether they may enter and change Chargiertermine: chargieren.manage. */
  readonly managesChargieren: boolean;
  /** Whether they may read the technical log: activity.log.read. */
  readonly readsTechnicalLog: boolean;
  /** Whether they may see the Health page: system.health.read. */
  readonly readsHealth: boolean;
  /** Whether they may change the worker limit: system.health.manage. */
  readonly managesHealth: boolean;
  /** Whether they may see the Updates page: packages.updates.manage. */
  readonly managesUpdates: boolean;
  /** Whether they may send Rundbriefe to members. */
  readonly sendsCirculars: boolean;
  /** Whether they may see the Verteiler: distributionLists.view. */
  readonly seesDistributionLists: boolean;
  /** Whether they may change the Verteiler: distributionLists.manage. */
  readonly managesDistributionLists: boolean;
  /**
   * Whether they may add members to the Verteiler by hand:
   * distributionLists.members.manage.
   */
  readonly managesDistributionListMembers: boolean;
  /** Whether they may sync contacts to their devices: members.contacts.sync. */
  readonly syncsContacts: boolean;
  /** Whether they may create Ablagen and see every one: files.manage. */
  readonly managesFiles: boolean;
  /** Whether their devices may open the Dateiablage: files.webdav. */
  readonly mountsFiles: boolean;
  /** Whether they may see the albums of events: photos.view. */
  readonly seesPhotos: boolean;
  /** Whether they may see the Korporationsverzeichnis: organizations.view. */
  readonly seesOrganizations: boolean;
  /**
   * Whether they may see memberships in other associations, at least
   * their own: affiliations.own.view.
   */
  readonly seesAffiliations: boolean;
  /**
   * Whether they may see the memberships of every member in other
   * associations: affiliations.all.view.
   */
  readonly seesAllAffiliations: boolean;
  /** Whether they may change the Korporationsverzeichnis: organizations.manage. */
  readonly managesOrganizations: boolean;
  /** Whether they may edit the public pages: website.edit. */
  readonly editsPages: boolean;
  /** Whether they may change what visitors see: website.publish. */
  readonly publishesPages: boolean;
  /** Whether they may manage the photos of every album: photos.all.manage. */
  readonly managesPhotos: boolean;
  /**
   * Which sections of the configuration they may change; the
   * configuration page shows when they may change at least one.
   */
  readonly configures: {
    /** The name and the addresses: association.settings.manage. */
    readonly association: boolean;
    /** The handover period of the semesters: semesters.manage. */
    readonly semesters: boolean;
    /** The sending of mail: system.mail.manage. */
    readonly mail: boolean;
    /** The activity log and the storage of the Dateiablage: files.manage. */
    readonly files: boolean;
  };
  /** Whether they may issue links that set the password of an account. */
  readonly issuesPasswordLinks: boolean;
};

/**
 * What the routes need from the rest of the app. app/composition provides
 * it, so the routes know no feature facade (ADR 026).
 */
export type AppRouterContext = {
  /** The theme the user chose for this browser. */
  readonly colorScheme: ColorSchemeStore;
  /** Which dates the Veranstaltungen show in this browser. */
  readonly eventsFilter: EventsFilterStore;
  /** Whether an upload or a download keeps the user waiting. */
  readonly transferNotice: TransferNoticeStore;
  /**
   * Whether the browser keeps the Secure cookies of the setup and the
   * session; without them, neither can work.
   */
  readonly cookies: "kept" | "refused";
  /** Whether the setup is finished, so the installation can be used. */
  readonly setupFinished: () => Promise<boolean>;
  /** The signed-in user, or null without a valid session. */
  readonly currentUser: () => Promise<AppUser | null>;
  /** Ends the session and shows the login. */
  readonly signOut: () => Promise<void>;
};

/**
 * The path of the setup, relative to /app/.
 */
const SETUP_PATH = "/setup";

/**
 * Until the setup is finished, the API offers nothing but the setup, so
 * every address shows it; afterwards the setup is gone (ADR 025).
 */
const rootRoute = createRootRouteWithContext<AppRouterContext>()({
  beforeLoad: async ({ context, location }) => {
    const finished = await context.setupFinished();
    const onSetup = location.pathname === SETUP_PATH;
    if (!finished && !onSetup) {
      throw redirect({ to: SETUP_PATH, replace: true });
    }
    if (finished && onSetup) {
      throw redirect({ to: "/", replace: true });
    }
  },
  errorComponent: ErrorRoute,
  notFoundComponent: NotFoundRoute,
});

const setupRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: SETUP_PATH,
  component: SetupRoute,
});

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/login",
  validateSearch: (search): { next?: string } => {
    const next = returnAddress(search.next);
    return next === undefined ? {} : { next };
  },
  beforeLoad: async ({ context, search }) => {
    if ((await context.currentUser()) !== null) {
      throw redirect(afterLogin(search.next));
    }
  },
  component: LoginRoute,
});

/**
 * The registration for visitors. Signed-in users have an account already.
 */
const registerRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/register",
  beforeLoad: async ({ context }) => {
    if ((await context.currentUser()) !== null) {
      throw redirect({ to: "/" });
    }
  },
  component: RegisterRoute,
});

/**
 * The page a password link leads to (ADR 030). It needs no session; using
 * the link replaces the session the browser has, if any.
 */
const passwordRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/password",
  component: PasswordRoute,
});

/**
 * The form that mails a reset link to those who forgot their password
 * (ADR 030). It needs no session.
 */
const forgotPasswordRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/password/forgot",
  component: ForgotPasswordRoute,
});

/**
 * The pages of signed-in users, inside the app shell. Without a session
 * they show the login instead (ADR 030).
 */
const shellRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: "shell",
  validateSearch: validateGlobalSearch,
  beforeLoad: async ({ context, location }) => {
    const user = await context.currentUser();
    if (user === null) {
      // A person's page answers like a missing one, so a visitor cannot
      // tell whether the person exists (ADR 021).
      if (location.pathname.startsWith("/profile/")) {
        throw notFound({ data: "signed-out" });
      }
      // The overview is where the login leads anyway, so it needs no
      // return address.
      throw redirect({
        to: "/login",
        search:
          location.href === "/"
            ? {}
            : { next: appReturnAddress(location.href) },
      });
    }
    return { user };
  },
  component: ShellRoute,
});

const homeRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/",
  // The view as ?ansicht=zeitstrahl, so it can be bookmarked.
  validateSearch: validateHomeSearch,
  component: HomeRoute,
});

const profileRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/profile",
  component: ProfileRoute,
});

const memberProfileRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/profile/$memberId",
  // The people page's query, so the way back returns to the same list.
  validateSearch: validateQuerySearch,
  component: ProfileRoute,
});

/**
 * The Verbindung's events as a list or calendar, and the page of one
 * event (PRD 007).
 */
const eventsRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/events",
  component: EventsRoute,
});

const eventRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/events/$slug",
  component: EventRoute,
});

/**
 * The page of one Chargiertermin (PRD 016). It has no navigation entry;
 * the Veranstaltungen lead to it.
 */
const chargierenDateRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/chargieren/$slug",
  component: ChargierenDateRoute,
});

/**
 * The page of one semester: its Chargen, Ämter, status changes and Leib
 * relations.
 */
const semesterRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/semesters/$semesterId",
  validateSearch: validateSemesterSearch,
  component: SemesterRoute,
});

/**
 * The table of every Charge and Amt ever held, with its search query in
 * the address as ?q=… (PRD 011). It has no navigation entry; the global
 * search links to it with chargenHref. The static path wins over
 * /semesters/$semesterId.
 */
const chargenRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/semesters/chargen",
  validateSearch: validateQuerySearch,
  component: ChargenRoute,
});

/**
 * The page that writes a Rundbrief to the members of chosen statuses
 * (PRD 010).
 */
const circularsRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/circulars",
  component: CircularsRoute,
});

/**
 * The Dateiablage: the Ablagen the user may read, and the directories and
 * files of one. Its search query is in the address as ?q=… (PRD 011);
 * in a directory, the search is limited to it.
 */
const filesRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/dateiablage",
  validateSearch: validateQuerySearch,
  component: FilesRoute,
});

const filesDirectoryRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/dateiablage/$directoryId",
  validateSearch: validateQuerySearch,
  component: FilesRoute,
});

/**
 * The Korporationsverzeichnis (PRD 015): the active and suspended
 * organizations by city, and the page of one organization. Its search
 * query is in the address as ?q=….
 */
const organizationsRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/organizations",
  validateSearch: validateQuerySearch,
  component: OrganizationsRoute,
});

const organizationRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/organizations/$slug",
  component: OrganizationRoute,
});

/**
 * The albums of events (PRD 013): every event with photos, and the album
 * of one.
 */
const photosRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/fotos",
  validateSearch: validateQuerySearch,
  component: PhotosRoute,
});

const photoAlbumRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/fotos/$eventId",
  component: PhotosAlbumRoute,
});

/**
 * The public pages (PRD 001): the list, the navigation and the settings of
 * the site, and the editor of one page, whose ID is never one of those
 * words. The API checks the permissions; the navigation only hides the entry from users
 * without it.
 */
const pagesRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/pages",
  component: PagesRoute,
});

const pagesNavigationRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/pages/navigation",
  component: PagesNavigationRoute,
});

const pagesSettingsRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/pages/settings",
  component: PagesSettingsRoute,
});

const pageEditorRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/pages/$pageId",
  component: PageEditorRoute,
});

/**
 * The people of the association, and with /<id> one person's profile
 * beside them, each with the page's query as ?q=….
 */
const directoryRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/people",
  validateSearch: validateQuerySearch,
  component: DirectoryRoute,
});

const directoryPersonRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/people/$memberId",
  validateSearch: validateQuerySearch,
  component: DirectoryRoute,
});

/**
 * The settings of the user in this browser, such as the theme.
 */
const settingsRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/settings",
  component: SettingsRoute,
});

/**
 * The management of what changes every semester: members, semesters with
 * their Funktionsträger, organizations and registration requests (PRD
 * 005, 006, 015). Its start page is the member list.
 */
const manageRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/manage",
});

const manageIndexRoute = createRoute({
  getParentRoute: () => manageRoute,
  path: "/",
  beforeLoad: () => {
    throw redirect({ to: "/manage/members", replace: true });
  },
});

/**
 * The member list, and with /<id> the data record of one member. The
 * search query of the list is in the address as ?q=… (PRD 011) and stays
 * there while a member is chosen.
 */
const manageMembersRoute = createRoute({
  getParentRoute: () => manageRoute,
  path: "/members",
  validateSearch: validateQuerySearch,
  component: ManageMembersRoute,
});

const manageMemberRoute = createRoute({
  getParentRoute: () => manageRoute,
  path: "/members/$memberId",
  validateSearch: validateQuerySearch,
  component: ManageMembersRoute,
});

/**
 * The semester list, with its search query in the address as ?q=…
 * (PRD 011).
 */
const manageSemestersRoute = createRoute({
  getParentRoute: () => manageRoute,
  path: "/semesters",
  validateSearch: validateQuerySearch,
  component: ManageSemestersRoute,
});

/** The organizations of the register to manage (PRD 015). */
const manageOrganizationsRoute = createRoute({
  getParentRoute: () => manageRoute,
  path: "/organizations",
  component: ManageOrganizationsRoute,
});

/** The palette the organizations' colours come from (PRD 015). */
const manageOrganizationColoursRoute = createRoute({
  getParentRoute: () => manageRoute,
  path: "/organizations/colours",
  component: ManageOrganizationColoursRoute,
});

/**
 * The Verteiler (PRD 014). The API checks distributionLists.view; the
 * navigation only hides the entry from users without it.
 */
const manageDistributionListsRoute = createRoute({
  getParentRoute: () => manageRoute,
  path: "/distribution-lists",
  component: ManageDistributionListsRoute,
});

const manageRegistrationsRoute = createRoute({
  getParentRoute: () => manageRoute,
  path: "/registrations",
  component: ManageRegistrationsRoute,
});

/**
 * The configuration of what is set up once: statuses, Funktionen,
 * Verbindlichkeiten, accounts, and the settings of the installation. Its
 * start page is the statuses.
 */
const configurationRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/configuration",
});

const configurationIndexRoute = createRoute({
  getParentRoute: () => configurationRoute,
  path: "/",
  beforeLoad: () => {
    throw redirect({ to: "/configuration/statuses", replace: true });
  },
});

const configurationStatusesRoute = createRoute({
  getParentRoute: () => configurationRoute,
  path: "/statuses",
  component: ManageStatusesRoute,
});

const configurationPositionsRoute = createRoute({
  getParentRoute: () => configurationRoute,
  path: "/positions",
  component: ManagePositionsRoute,
});

const configurationObligationsRoute = createRoute({
  getParentRoute: () => configurationRoute,
  path: "/obligations",
  component: ManageObligationsRoute,
});

const configurationUsersRoute = createRoute({
  getParentRoute: () => configurationRoute,
  path: "/users",
  component: ManageUsersRoute,
});

/**
 * The settings of the installation, such as the sending of mail, apart
 * from the settings of the user in this browser.
 */
const configurationGeneralRoute = createRoute({
  getParentRoute: () => configurationRoute,
  path: "/general",
  component: ConfigurationGeneralRoute,
});

/**
 * The upkeep of the installation itself: the technical log, the Health
 * page, and the updates (ADR 035, ADR 045, PRD 003). Its start page is the first one the user may
 * open; for a user who may open none, the address answers as a missing
 * one.
 */
const systemRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/system",
});

const systemIndexRoute = createRoute({
  getParentRoute: () => systemRoute,
  path: "/",
  beforeLoad: ({ context }) => {
    const start = systemStartPath(context.user);
    if (start === undefined) {
      throw notFound();
    }
    throw redirect({ to: start, replace: true });
  },
});

/**
 * The technical log (ADR 035). The API checks activity.log.read; the
 * navigation only hides the entry from users without it. The filter is
 * in the address, so a reload keeps it, going back restores the previous
 * one, and a link such as ?correlation=<id>&minLevel=debug leads to it.
 */
const systemLogRoute = createRoute({
  getParentRoute: () => systemRoute,
  path: "/log",
  validateSearch: validateLogSearch,
  component: SystemLogRoute,
});

/**
 * The Health page (ADR 045). The API checks system.health.read; the
 * navigation only hides the entry from users without it. The range is in
 * the address as ?range=…, so a reload keeps it.
 */
const systemHealthRoute = createRoute({
  getParentRoute: () => systemRoute,
  path: "/health",
  validateSearch: validateHealthSearch,
  component: SystemHealthRoute,
});

/**
 * The Updates page (PRD 003). The API checks packages.updates.manage; the
 * navigation only hides the entry from users without it.
 */
const systemUpdatesRoute = createRoute({
  getParentRoute: () => systemRoute,
  path: "/updates",
  component: SystemUpdatesRoute,
});

const routeTree = rootRoute.addChildren([
  setupRoute,
  loginRoute,
  registerRoute,
  passwordRoute,
  forgotPasswordRoute,
  shellRoute.addChildren([
    homeRoute,
    profileRoute,
    memberProfileRoute,
    directoryRoute,
    directoryPersonRoute,
    eventsRoute,
    eventRoute,
    chargierenDateRoute,
    semesterRoute,
    chargenRoute,
    circularsRoute,
    filesRoute,
    filesDirectoryRoute,
    organizationsRoute,
    organizationRoute,
    photosRoute,
    photoAlbumRoute,
    pagesRoute,
    pagesNavigationRoute,
    pagesSettingsRoute,
    pageEditorRoute,
    settingsRoute,
    manageRoute.addChildren([
      manageIndexRoute,
      manageMembersRoute,
      manageMemberRoute,
      manageSemestersRoute,
      manageOrganizationsRoute,
      manageOrganizationColoursRoute,
      manageDistributionListsRoute,
      manageRegistrationsRoute,
    ]),
    configurationRoute.addChildren([
      configurationIndexRoute,
      configurationStatusesRoute,
      configurationPositionsRoute,
      configurationObligationsRoute,
      configurationUsersRoute,
      configurationGeneralRoute,
    ]),
    systemRoute.addChildren([
      systemIndexRoute,
      systemLogRoute,
      systemHealthRoute,
      systemUpdatesRoute,
    ]),
  ]),
]);

/**
 * The router of the app below /app/. Routes are defined in code, not by
 * files (ADR 002).
 */
export function createAppRouter(context: AppRouterContext) {
  return createRouter({
    routeTree,
    basepath: "/app",
    context,
    defaultPreload: false,
  });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}
