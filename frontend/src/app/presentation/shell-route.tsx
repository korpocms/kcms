import {
  getRouteApi,
  Outlet,
  useMatchRoute,
  useNavigate,
} from "@tanstack/react-router";
import type { ReactElement } from "react";
import { useMessages } from "../../core/i18n/public-api/catalog";
import { SearchQueryProvider } from "../../core/search-query/public-api/search-query-context";
import { Omnibox } from "../../features/omnisearch/presentation/entry/omnibox";
import { useAssociationName } from "../../features/association/presentation/entry/association-name";
import { useOwnMember } from "../../features/members/presentation/entry/own-member";
import { PhotosUploadProgress } from "../../features/photos/presentation/entry/upload-progress";
import { useOpenRequestCount } from "../../features/registration/presentation/entry/open-requests-count";
import { useUpdatesAttention } from "../../features/packages/presentation/entry/use-updates-attention";
import { useGlobalSearch, withoutGlobalSearch } from "./global-search";
import { appMessages } from "./messages/app-messages";
import {
  appNavigation,
  menuBadgeLabel,
  type NavigationPath,
  type SubpagePath,
  resultHref,
  searchViewHref,
  showsPage,
} from "./navigation";
import { photosAlbumHref } from "./photos-route";
import { ShellPage } from "./shell-page";
import { useTransferNotice } from "./transfer-notice";

const shell = getRouteApi("/shell");

/**
 * The app shell around the pages of signed-in users, with the user the
 * route checked before it loaded, their member, once it loaded, and the
 * name of the association, once it loaded and while one is set, and the
 * global search, which ?suche=… in the address opens with a query, and the
 * progress of photo uploads, which runs on across pages, and a notice
 * while a transfer keeps the user waiting. Search queries
 * below it read dates in the instance's time zone.
 */
export function ShellRoute(): ReactElement {
  const { user, signOut, transferNotice } = shell.useRouteContext();
  const messages = useMessages(appMessages);
  const matchRoute = useMatchRoute();
  const navigate = useNavigate();
  const ownMember = useOwnMember(user.displayName);
  const brandName = useAssociationName(messages.shell.productName);
  const openRegistrations = useOpenRequestCount(user.managesRegistrations);
  const update = useUpdatesAttention(user.managesUpdates);
  const search = useGlobalSearch(shell.useSearch().suche, () => {
    void navigate({
      to: ".",
      search: (previous) => withoutGlobalSearch(previous),
      replace: true,
    });
  });
  const isCurrent = (
    path: NavigationPath | SubpagePath,
    fuzzy: boolean,
  ): boolean => matchRoute({ to: path, fuzzy }) !== false;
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
          update,
          messages.shell,
        )}
        navigation={appNavigation(
          messages.navigation,
          messages.manage,
          messages.configure,
          messages.system,
          isCurrent,
          openRegistrations,
          update,
          (path) => showsPage(user, path),
        )}
        onProfile={() => {
          void navigate({ to: "/profile" });
        }}
        onSettings={() => {
          void navigate({ to: "/settings" });
        }}
        onSignOut={signOutNow}
        transferNotice={useTransferNotice(transferNotice)}
        search={
          <Omnibox
            {...search}
            links={{
              result: (target) => resultHref(target, user),
              all: (kind, query, directoryId) =>
                searchViewHref(kind, query, user, directoryId),
            }}
          />
        }
        content={<Outlet />}
      />
      <PhotosUploadProgress albumHref={photosAlbumHref} />
    </SearchQueryProvider>
  );
}
