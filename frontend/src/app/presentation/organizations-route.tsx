import { useNavigate, useSearch } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { DirectoryScreen } from "../../features/organizations/presentation/entry/directory-screen";
import { queryOf, querySearch, replacesHistory } from "./query-search";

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
