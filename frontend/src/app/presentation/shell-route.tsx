import {
  getRouteApi,
  Outlet,
  useMatchRoute,
  useNavigate,
} from "@tanstack/react-router";
import type { ReactElement } from "react";
import { useMessages } from "../../core/i18n/public-api/catalog";
import { useOwnMember } from "../../features/members/presentation/entry/own-member";
import { useOpenRequestCount } from "../../features/registration/presentation/entry/open-requests-count";
import { appMessages } from "./messages/app-messages";
import {
  appNavigation,
  menuBadgeLabel,
  type NavigationPath,
  showsPage,
} from "./navigation";
import { ShellPage } from "./shell-page";

const shell = getRouteApi("/shell");

/**
 * The app shell around the pages of signed-in users, with the user the
 * route checked before it loaded and their member, once it loaded.
 */
export function ShellRoute(): ReactElement {
  const { user, signOut } = shell.useRouteContext();
  const messages = useMessages(appMessages);
  const matchRoute = useMatchRoute();
  const navigate = useNavigate();
  const ownMember = useOwnMember(user.displayName);
  const openRegistrations = useOpenRequestCount(user.managesRegistrations);
  const isCurrent = (path: NavigationPath, fuzzy: boolean): boolean =>
    matchRoute({ to: path, fuzzy }) !== false;
  const signOutNow = (): void => {
    void signOut();
  };
  return (
    <ShellPage
      userName={ownMember.name}
      callName={ownMember.callName}
      photoUrl={ownMember.photoUrl}
      menuBadgeLabel={menuBadgeLabel(
        openRegistrations,
        messages.shell.menuOpen,
      )}
      navigation={appNavigation(
        messages.navigation,
        messages.manage,
        messages.configure,
        isCurrent,
        openRegistrations,
        (path) => showsPage(user, path),
      )}
      onProfile={() => {
        void navigate({ to: "/profile" });
      }}
      onSettings={() => {
        void navigate({ to: "/settings" });
      }}
      onSignOut={signOutNow}
      content={<Outlet />}
    />
  );
}
