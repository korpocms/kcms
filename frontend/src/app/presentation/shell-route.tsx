import { getRouteApi, Outlet, useMatchRoute } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { useMessages } from "../../core/i18n/public-api/catalog";
import { appMessages } from "./messages/app-messages";
import { appNavigation, type NavigationPath } from "./navigation";
import { ShellPage } from "./shell-page";

const shell = getRouteApi("/shell");

/**
 * The app shell around the pages of signed-in users, with the user the
 * route checked before it loaded.
 */
export function ShellRoute(): ReactElement {
  const { user, signOut } = shell.useRouteContext();
  const messages = useMessages(appMessages).navigation;
  const matchRoute = useMatchRoute();
  const isCurrent = (path: NavigationPath): boolean =>
    matchRoute({ to: path }) !== false;
  const signOutNow = (): void => {
    void signOut();
  };
  return (
    <ShellPage
      userName={user.displayName}
      navigation={appNavigation(messages, isCurrent)}
      onSignOut={signOutNow}
      content={<Outlet />}
    />
  );
}
