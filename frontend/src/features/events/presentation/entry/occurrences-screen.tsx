import type { ReactElement } from "react";
import { useOccurrencesViewModel } from "../view-models/use-occurrences-view-model";
import { OccurrencesView } from "../views/occurrences-view";
import { useEventsFacade } from "./events-facade-context";

/**
 * The events of the Verbindung as a list or calendar, for everybody who
 * may see events; internal ones only with events.internal.view.
 */
export function OccurrencesScreen(): ReactElement {
  const viewModel = useOccurrencesViewModel(useEventsFacade());
  return <OccurrencesView {...viewModel} />;
}
