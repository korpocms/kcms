import type { ReactElement } from "react";
import type { LogSearch } from "../view-models/log-filter";
import { useLogViewModel } from "../view-models/use-log-view-model";
import { LogView } from "../views/log-view";
import { useActivityFacade } from "./activity-facade-context";

/**
 * The technical log. Its filter is search, which the route reads from
 * the address of the page; a changed filter goes to onSearchChange.
 */
export function LogScreen(props: {
  search: LogSearch;
  onSearchChange: (search: LogSearch) => void;
}): ReactElement {
  const viewModel = useLogViewModel(
    useActivityFacade(),
    props.search,
    props.onSearchChange,
  );
  return <LogView {...viewModel} />;
}
