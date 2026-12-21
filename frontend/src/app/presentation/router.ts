import {
  createRootRouteWithContext,
  createRoute,
  createRouter,
  redirect,
} from "@tanstack/react-router";
import { ErrorRoute } from "./error-route";
import { HomeRoute } from "./home-route";
import { LoginRoute } from "./login-route";
import { NotFoundRoute } from "./not-found-route";
import { SetupRoute } from "./setup-route";
import { ShellRoute } from "./shell-route";

/**
 * The signed-in user as the app's pages show them.
 */
export type AppUser = {
  readonly displayName: string;
};

/**
 * What the routes need from the rest of the app. app/composition provides
 * it, so the routes know no feature facade (ADR 026).
 */
export type AppRouterContext = {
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
  beforeLoad: async ({ context }) => {
    if ((await context.currentUser()) !== null) {
      throw redirect({ to: "/" });
    }
  },
  component: LoginRoute,
});

/**
 * The pages of signed-in users, inside the app shell. Without a session
 * they show the login instead (ADR 030).
 */
const shellRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: "shell",
  beforeLoad: async ({ context }) => {
    const user = await context.currentUser();
    if (user === null) {
      throw redirect({ to: "/login" });
    }
    return { user };
  },
  component: ShellRoute,
});

const homeRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: "/",
  component: HomeRoute,
});

const routeTree = rootRoute.addChildren([
  setupRoute,
  loginRoute,
  shellRoute.addChildren([homeRoute]),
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
