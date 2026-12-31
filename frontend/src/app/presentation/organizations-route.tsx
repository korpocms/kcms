import {
  getRouteApi,
  useNavigate,
  useParams,
  useSearch,
} from "@tanstack/react-router";
import type { ReactElement, ReactNode } from "react";
import { OrganizationMembersSection } from "../../features/affiliations/presentation/entry/organization-members-section";
import { VisitsSection } from "../../features/chargieren/presentation/entry/visits-section";
import { DirectoryScreen } from "../../features/organizations/presentation/entry/directory-screen";
import { OrganizationPageScreen } from "../../features/organizations/presentation/entry/organization-page-screen";
import { chargierenDateHref, profileHref } from "./navigation";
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
 * current on the page. Who may see the memberships of every member also
 * sees who belongs to it, and who may see Chargiertermine those it hosts.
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
      sections={(id) => (
        <>
          {members(user.seesAllAffiliations, id)}
          {visits(user.seesChargieren, id)}
        </>
      )}
    />
  );
}

/** Loads nothing for a user who may not see who belongs to it. */
function members(isSeen: boolean, organizationId: string): ReactNode {
  switch (isSeen) {
    case false:
      return null;
    case true:
      return (
        <OrganizationMembersSection
          organizationId={organizationId}
          profileHref={profileHref}
        />
      );
  }
}

/** Loads nothing for a user who may not see Chargiertermine. */
function visits(isSeen: boolean, hostId: string): ReactNode {
  switch (isSeen) {
    case false:
      return null;
    case true:
      return <VisitsSection hostId={hostId} dateHref={chargierenDateHref} />;
  }
}
