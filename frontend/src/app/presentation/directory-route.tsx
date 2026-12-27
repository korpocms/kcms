import {
  useLocation,
  useNavigate,
  useParams,
  useSearch,
} from "@tanstack/react-router";
import type { ReactElement } from "react";
import { DirectoryScreen } from "../../features/members/presentation/entry/directory-screen";
import { useCurrentChargen } from "../../features/semesters/presentation/entry/use-current-chargen";
import { MemberProfile } from "./member-profile";
import { globalSearchHrefOver, personHref } from "./navigation";
import { queryOf, querySearch, replacesHistory } from "./query-search";

/**
 * The people of the association at /app/people, and with /<id> a
 * person's profile beside them, which expands to the profile page, with
 * the Chargen Semesters knows for the current semester and the page's
 * query as ?q=….
 */
export function DirectoryRoute(): ReactElement {
  const { memberId } = useParams({ strict: false });
  const query = queryOf(useSearch({ strict: false }));
  const navigate = useNavigate();
  const location = useLocation();
  return (
    <DirectoryScreen
      personHref={(id) => personHref(id, query)}
      openId={memberId}
      profile={(id) => <MemberProfile memberId={id} />}
      onClose={() => {
        void navigate({ to: "/people", search: querySearch(query) });
      }}
      onExpand={(id) => {
        void navigate({
          to: "/profile/$memberId",
          params: { memberId: id },
          search: querySearch(query),
        });
      }}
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
