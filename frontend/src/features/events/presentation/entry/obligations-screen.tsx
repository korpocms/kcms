import type { ReactElement } from "react";
import { useObligationsViewModel } from "../view-models/use-obligations-view-model";
import { ObligationsView } from "../views/obligations-view";
import { useEventsFacade } from "./events-facade-context";

/**
 * The administration of Verbindlichkeiten. Needs events.manage to change
 * them.
 */
export function ObligationsScreen(): ReactElement {
  const viewModel = useObligationsViewModel(useEventsFacade());
  return <ObligationsView {...viewModel} />;
}
