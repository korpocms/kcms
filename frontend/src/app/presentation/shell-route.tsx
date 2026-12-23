import {
  getRouteApi,
  Outlet,
  useMatchRoute,
  useNavigate,
} from "@tanstack/react-router";
import type { ReactElement } from "react";
import { useMessages } from "../../core/i18n/public-api/catalog";
import { SearchQueryProvider } from "../../core/search-query/public-api/search-query-context";
import { useAssociationName } from "../../features/association/presentation/entry/association-name";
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
 * route checked before it loaded, their member, once it loaded, and the
 * name of the association, once it loaded and while one is set. Search
 * queries below it read dates in the instance's time zone.
 */
export function ShellRoute(): ReactElement {
  const { user, signOut } = shell.useRouteContext();
  const messages = useMessages(appMessages);
  const matchRoute = useMatchRoute();
  const navigate = useNavigate();
  const ownMember = useOwnMember(user.displayName);
  const brandName = useAssociationName(messages.shell.productName);
  const openRegistrations = useOpenRequestCount(user.managesRegistrations);
  const isCurrent = (path: NavigationPath, fuzzy: boolean): boolean =>
    matchRoute({ to: path, fuzzy }) !== false;
  const signOutNow = (): void => {
    void signOut();
  };
  return (
    <SearchQueryProvider timeZone={user.timeZone}>
      <ShellPage
        brandName={brandName}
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
    </SearchQueryProvider>
  );
}
