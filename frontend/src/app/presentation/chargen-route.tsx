import {
  getRouteApi,
  useLocation,
  useNavigate,
  useSearch,
} from "@tanstack/react-router";
import type { ReactElement } from "react";
import { ChargenScreen } from "../../features/semesters/presentation/entry/chargen-screen";
import { globalSearchHrefOver, showsPage } from "./navigation";
import { queryOf, querySearch, replacesHistory } from "./query-search";

const shell = getRouteApi("/shell");

/**
 * The table of every Charge and Amt at /app/semesters/chargen, with its
 * query as ?q=… (PRD 011). It has no navigation entry; the global search
 * links to it. The API checks semesters.view. A row opens its member's
 * data record for those who manage members, else their profile.
 */
export function ChargenRoute(): ReactElement {
  const query = queryOf(useSearch({ strict: false }));
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = shell.useRouteContext();
  const managesMembers = showsPage(user, "/manage/members");
  return (
    <ChargenScreen
      query={query}
      globalSearchHref={globalSearchHrefOver(location)}
      onQueryChange={(changed, change) => {
        void navigate({
          to: ".",
          search: querySearch(changed),
          replace: replacesHistory(change),
        });
      }}
      onOpenMember={(memberId) => {
        switch (managesMembers) {
          case true:
            void navigate({
              to: "/manage/members/$memberId",
              params: { memberId },
            });
            return;
          case false:
            void navigate({ to: "/profile/$memberId", params: { memberId } });
            return;
        }
      }}
    />
  );
}
