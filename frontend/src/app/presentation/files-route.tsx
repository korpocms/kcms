import {
  getRouteApi,
  useLocation,
  useNavigate,
  useParams,
  useSearch,
} from "@tanstack/react-router";
import type { ReactElement } from "react";
import { FilesScreen } from "../../features/files/presentation/entry/files-screen";
import { filesHref, globalSearchHrefOver } from "./navigation";
import { ProblemPage } from "./problem-page";
import { queryOf, querySearch, replacesHistory } from "./query-search";

const shell = getRouteApi("/shell");

/**
 * The Dateiablage at /app/dateiablage, and a directory of it at
 * /app/dateiablage/<id>, each with the query of its search as ?q=….
 * Opening a directory leaves the search; removing the open folder from
 * the search keeps the query at the top, which searches every readable
 * file. A missing directory and one the user may not read show the same
 * "Seite nicht gefunden" (ADR 039).
 */
export function FilesRoute(): ReactElement {
  const { user } = shell.useRouteContext();
  const { directoryId } = useParams({ strict: false });
  const query = queryOf(useSearch({ strict: false }));
  const navigate = useNavigate();
  const location = useLocation();
  return (
    <FilesScreen
      directoryId={directoryId}
      canCreateRoot={user.managesFiles}
      navigation={{
        href: filesHref,
        openDirectory: (id) => {
          void navigate({
            to: "/dateiablage/$directoryId",
            params: { directoryId: id },
          });
        },
        query,
        onQueryChange: (changed, change) => {
          void navigate({
            to: ".",
            search: querySearch(changed),
            replace: replacesHistory(change),
          });
        },
        searchEverywhere: (changed) => {
          void navigate({ to: "/dateiablage", search: querySearch(changed) });
        },
        globalSearchHref: globalSearchHrefOver(location),
      }}
      missing={
        <ProblemPage
          problem="not-found"
          onAction={() => {
            void navigate({ to: "/" });
          }}
        />
      }
    />
  );
}
