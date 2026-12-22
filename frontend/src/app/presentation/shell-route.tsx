import {
  getRouteApi,
  Outlet,
  useLocation,
  useMatchRoute,
} from "@tanstack/react-router";
import type { ReactElement } from "react";
import { useMessages } from "../../core/i18n/public-api/catalog";
import { useOpenRequestCount } from "../../features/registration/presentation/entry/open-requests-count";
import { appMessages } from "./messages/app-messages";
import { appNavigation, type NavigationPath } from "./navigation";
import { ShellPage } from "./shell-page";

const shell = getRouteApi("/shell");

/**
 * The app shell around the pages of signed-in users, with the user the
 * route checked before it loaded and the navigation entries of plugins.
 */
export function ShellRoute(): ReactElement {
  const { user, plugins, signOut } = shell.useRouteContext();
  const currentPath = useLocation({ select: (location) => location.pathname });
  const messages = useMessages(appMessages);
  const matchRoute = useMatchRoute();
  const openRegistrations = useOpenRequestCount(user.managesRegistrations);
  const isCurrent = (path: NavigationPath, fuzzy: boolean): boolean =>
    matchRoute({ to: path, fuzzy }) !== false;
  const signOutNow = (): void => {
    void signOut();
  };
  return (
    <ShellPage
      userName={user.displayName}
      navigation={appNavigation(
        messages.navigation,
        messages.manage,
        isCurrent,
        {
          entries: plugins.navigation,
          currentPath,
        },
        openRegistrations,
      )}
      onSignOut={signOutNow}
      content={<Outlet />}
    />
  );
}
