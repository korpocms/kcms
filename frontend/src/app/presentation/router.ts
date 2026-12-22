import {
  createRootRouteWithContext,
  createRoute,
  createRouter,
  notFound,
  redirect,
} from "@tanstack/react-router";
import type { ComponentType } from "react";
import { returnAddress } from "./addresses";
import type { ColorSchemeStore } from "./color-scheme";
import { DirectoryRoute } from "./directory-route";
import { ErrorRoute } from "./error-route";
import { HomeRoute } from "./home-route";
import { LoginRoute } from "./login-route";
import {
  ManageMembersRoute,
  ManagePositionsRoute,
  ManageRegistrationsRoute,
  ManageSemestersRoute,
  ManageStatusesRoute,
  ManageUsersRoute,
} from "./manage-routes";
import { NotFoundRoute } from "./not-found-route";
import { PluginErrorRoute } from "./plugin-error-route";
import { PluginRoute } from "./plugin-route";
import { ProfileRoute } from "./profile-route";
import { RegisterRoute } from "./register-route";
import { SettingsRoute } from "./settings-route";
import { SetupRoute } from "./setup-route";
import { ShellRoute } from "./shell-route";

/**
 * The signed-in user as the app's pages show them.
 */
export type AppUser = {
  readonly displayName: string;
  /** Whether they may see the registration requests, so their count is loaded. */
  readonly managesRegistrations: boolean;
  /** Whether they may change the permissions of statuses and positions. */
  readonly managesGroupPermissions: boolean;
  /** Whether they may block accounts and grant administration. */
  readonly administersUsers: boolean;
};

/**
 * What a plugin address below /plugins/<id> shows: a page the plugin
 * registered, or why there is none (ADR 012).
 */
export type AppPluginPage =
  | { readonly kind: "page"; readonly page: ComponentType }
  | { readonly kind: "failed" }
  | { readonly kind: "needs-built-app" }
  | { readonly kind: "not-found" };

/**
 * What the enabled plugins add for the signed-in user: navigation entries
 * with paths relative to /app/, and pages by plugin ID and the path below
 * /plugins/<id>, undefined for the plugin's start page.
 */
export type AppPlugins = {
  readonly navigation: readonly {
    readonly label: string;
    readonly path: string;
  }[];
  page(pluginId: string, path: string | undefined): AppPluginPage;
};

/**
 * What the routes need from the rest of the app. app/composition provides
 * it, so the routes know no feature facade (ADR 026).
 */
export type AppRouterContext = {
  /** The theme the user chose for this browser. */
  readonly colorScheme: ColorSchemeStore;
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
  /** The plugins of the signed-in user, loaded once per session. */
  readonly plugins: () => Promise<AppPlugins>;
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
  beforeLoad: async ({ context }) => {
    if ((await context.currentUser()) !== null) {
      throw redirect({ to: "/" });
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
 * The pages of signed-in users, inside the app shell. Without a session
 * they show the login instead (ADR 030).
 */
const shellRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: "shell",
  beforeLoad: async ({ context, location }) => {
    const user = await context.currentUser();
    if (user === null) {
      // A person's page answers like a missing one, so a visitor cannot
      // tell whether the person exists (ADR 021).
      if (location.pathname.startsWith("/profile/")) {
        throw notFound({ data: "signed-out" });
      }
      throw redirect({ to: "/login", search: { next: location.href } });
    }
    return { user, plugins: await context.plugins() };
  },
  component: ShellRoute,
});

const homeRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/",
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
  component: ProfileRoute,
});

const directoryRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/people",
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
 * The pages of plugins, each below its own error boundary, so a plugin
 * that fails while rendering leaves the shell working (ADR 012).
 */
const pluginRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/plugins/$pluginId/$",
  component: PluginRoute,
  errorComponent: PluginErrorRoute,
});

/**
 * The management of members, statuses, semesters, positions, accounts,
 * and registration requests (PRD 005). Its start page is the member list.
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

const manageMembersRoute = createRoute({
  getParentRoute: () => manageRoute,
  path: "/members",
  component: ManageMembersRoute,
});

const manageMemberRoute = createRoute({
  getParentRoute: () => manageRoute,
  path: "/members/$memberId",
  component: ManageMembersRoute,
});

const manageStatusesRoute = createRoute({
  getParentRoute: () => manageRoute,
  path: "/statuses",
  component: ManageStatusesRoute,
});

const manageSemestersRoute = createRoute({
  getParentRoute: () => manageRoute,
  path: "/semesters",
  component: ManageSemestersRoute,
});

const managePositionsRoute = createRoute({
  getParentRoute: () => manageRoute,
  path: "/positions",
  component: ManagePositionsRoute,
});

const manageRegistrationsRoute = createRoute({
  getParentRoute: () => manageRoute,
  path: "/registrations",
  component: ManageRegistrationsRoute,
});

const manageUsersRoute = createRoute({
  getParentRoute: () => manageRoute,
  path: "/users",
  component: ManageUsersRoute,
});

const routeTree = rootRoute.addChildren([
  setupRoute,
  loginRoute,
  registerRoute,
  shellRoute.addChildren([
    homeRoute,
    profileRoute,
    memberProfileRoute,
    directoryRoute,
    settingsRoute,
    manageRoute.addChildren([
      manageIndexRoute,
      manageMembersRoute,
      manageMemberRoute,
      manageStatusesRoute,
      manageSemestersRoute,
      managePositionsRoute,
      manageUsersRoute,
      manageRegistrationsRoute,
    ]),
    pluginRoute,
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
