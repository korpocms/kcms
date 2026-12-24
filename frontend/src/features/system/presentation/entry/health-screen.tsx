import type { ReactElement } from "react";
import type { HealthSearch } from "../view-models/health-range";
import { useHealthViewModel } from "../view-models/use-health-view-model";
import { HealthView } from "../views/health-view";
import { useSystemFacade } from "./system-facade-context";

/**
 * The Health page of ADR 045. Its range is search, which the route reads
 * from the address of the page; a changed range goes to onSearchChange.
 * manages tells whether the user may change the worker limit:
 * system.health.manage. searchOperation is the operation of the global
 * search, whose p95 is a headline figure. logHref is the address of the technical log for
 * a request's correlation ID.
 */
export function HealthScreen(props: {
  search: HealthSearch;
  onSearchChange: (search: HealthSearch) => void;
  manages: boolean;
  searchOperation: string;
  logHref: (correlation: string) => string;
}): ReactElement {
  const viewModel = useHealthViewModel(
    useSystemFacade(),
    props.search,
    props.onSearchChange,
    props.manages,
    props.searchOperation,
  );
  return <HealthView {...viewModel} logHref={props.logHref} />;
}
