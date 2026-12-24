import { useLocation, useNavigate, useSearch } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { DirectoryScreen } from "../../features/members/presentation/entry/directory-screen";
import { useCurrentChargen } from "../../features/semesters/presentation/entry/use-current-chargen";
import { globalSearchHrefOver, profileHref } from "./navigation";
import { queryOf, querySearch, replacesHistory } from "./query-search";

/**
 * The people of the association at /app/people, each linking to their
 * profile, with the Chargen Semesters knows for the current semester and
 * the page's query as ?q=….
 */
export function DirectoryRoute(): ReactElement {
  const query = queryOf(useSearch({ strict: false }));
  const navigate = useNavigate();
  const location = useLocation();
  return (
    <DirectoryScreen
      profileHref={profileHref}
      chargen={useCurrentChargen()}
      query={query}
      globalSearchHref={globalSearchHrefOver(location)}
      onQueryChange={(changed, change) => {
        void navigate({
          to: ".",
          search: querySearch(changed),
          replace: replacesHistory(change),
        });
      }}
    />
  );
}
