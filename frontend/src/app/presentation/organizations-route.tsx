import {
  getRouteApi,
  useNavigate,
  useParams,
  useSearch,
} from "@tanstack/react-router";
import type { ReactElement } from "react";
import { VisitsSection } from "../../features/chargieren/presentation/entry/visits-section";
import { DirectoryScreen } from "../../features/organizations/presentation/entry/directory-screen";
import { OrganizationPageScreen } from "../../features/organizations/presentation/entry/organization-page-screen";
import { chargierenDateHref } from "./navigation";
import { queryOf, querySearch, replacesHistory } from "./query-search";

const shell = getRouteApi("/shell");

/** The address of an organization's page. */
export function organizationHref(slug: string): string {
  return `/app/organizations/${encodeURIComponent(slug)}`;
}

/**
 * The Korporationsverzeichnis at /app/organizations, with its search query
 * as ?q=…. Typing replaces the address, so Back does not step through
 * every keystroke.
 */
export function OrganizationsRoute(): ReactElement {
  const query = queryOf(useSearch({ strict: false }));
  const navigate = useNavigate();
  return (
    <DirectoryScreen
      query={query}
      onQueryChange={(changed) => {
        void navigate({
          to: ".",
          search: querySearch(changed),
          replace: replacesHistory("typing"),
        });
      }}
      organizationHref={organizationHref}
    />
  );
}

/**
 * The page of one organization at /app/organizations/<slug>. Its back
 * button leads to the Korporationsverzeichnis, whose menu entry stays
 * current on the page. Who may see Chargiertermine also sees those the
 * organization hosts.
 */
export function OrganizationRoute(): ReactElement {
  const { slug } = useParams({ from: "/shell/organizations/$slug" });
  const { user } = shell.useRouteContext();
  const navigate = useNavigate();
  return (
    <OrganizationPageScreen
      slug={slug}
      organizationHref={organizationHref}
      onBack={() => {
        void navigate({ to: "/organizations" });
      }}
      sections={(id) => {
        switch (user.seesChargieren) {
          case false:
            return null;
          case true:
            return <VisitsSection hostId={id} dateHref={chargierenDateHref} />;
        }
      }}
    />
  );
}
