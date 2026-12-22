import type { ReactElement } from "react";
import { useLogViewModel } from "../view-models/use-log-view-model";
import { LogView } from "../views/log-view";
import { useActivityFacade } from "./activity-facade-context";

/**
 * The technical log.
 */
export function LogScreen(): ReactElement {
  const viewModel = useLogViewModel(useActivityFacade());
  return <LogView {...viewModel} />;
}
