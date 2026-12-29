import type { SiteLinks } from "../../features/website/presentation/entry/pages-screen";
import { getRouteApi, useNavigate, useParams } from "@tanstack/react-router";
import type { ReactElement } from "react";
import {
  PageEditorScreen,
  PagesScreen,
} from "../../features/website/presentation/entry/pages-screen";
import {
  NavigationScreen,
  SiteSettingsScreen,
} from "../../features/website/presentation/entry/site-screens";

const shell = getRouteApi("/shell");

function pageHref(pageId: string): string {
  return `/app/pages/${encodeURIComponent(pageId)}`;
}

/** The navigation and the settings, only for users who may change them. */
function useSiteLinks(): SiteLinks {
  const navigate = useNavigate();
  const { user } = shell.useRouteContext();
  switch (user.publishesPages) {
    case false:
      return { kind: "hidden" };
    case true:
      return {
        kind: "shown",
        onNavigation: () => {
          void navigate({ to: "/pages/navigation" });
        },
        onSettings: () => {
          void navigate({ to: "/pages/settings" });
        },
      };
  }
}

/** The public pages at /app/pages (PRD 001). */
export function PagesRoute(): ReactElement {
  const navigate = useNavigate();
  return (
    <PagesScreen
      pageHref={pageHref}
      onOpen={(pageId) => {
        void navigate({ to: "/pages/$pageId", params: { pageId } });
      }}
      site={useSiteLinks()}
    />
  );
}

/** The editor of a public page at /app/pages/<pageId>. */
export function PageEditorRoute(): ReactElement {
  const { pageId } = useParams({ from: "/shell/pages/$pageId" });
  const navigate = useNavigate();
  return (
    <PageEditorScreen
      pageId={pageId}
      onBack={() => {
        void navigate({ to: "/pages" });
      }}
    />
  );
}

/** The navigation of the public pages at /app/pages/navigation. */
export function PagesNavigationRoute(): ReactElement {
  const navigate = useNavigate();
  return (
    <NavigationScreen
      onBack={() => {
        void navigate({ to: "/pages" });
      }}
    />
  );
}

/** The settings of the public site at /app/pages/settings. */
export function PagesSettingsRoute(): ReactElement {
  const navigate = useNavigate();
  return (
    <SiteSettingsScreen
      onBack={() => {
        void navigate({ to: "/pages" });
      }}
    />
  );
}
