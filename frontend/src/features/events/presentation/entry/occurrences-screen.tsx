import type { ReactElement } from "react";
import { useOccurrencesViewModel } from "../view-models/use-occurrences-view-model";
import { OccurrencesView } from "../views/occurrences-view";
import { useEventsFacade } from "./events-facade-context";

/**
 * The events of the Verbindung as a list or calendar, for everybody who
 * may see events; internal ones only with events.internal.view.
 * onOpenEvent opens the page of the event with the slug.
 */
export function OccurrencesScreen(props: {
  onOpenEvent: (slug: string) => void;
}): ReactElement {
  const viewModel = useOccurrencesViewModel(
    useEventsFacade(),
    props.onOpenEvent,
  );
  return <OccurrencesView {...viewModel} />;
}
