import type { ReactElement } from "react";
import { useOccurrencesViewModel } from "../view-models/use-occurrences-view-model";
import { type FurtherDates, OccurrencesView } from "../views/occurrences-view";
import { useEventsFacade } from "./events-facade-context";

export type { FurtherDates };

/**
 * The events of the Verbindung as a list or calendar, for everybody who
 * may see events; internal ones only with events.internal.view.
 * onOpenEvent opens the page of the event with the slug. further places
 * dates of another feature on the page.
 */
export function OccurrencesScreen(props: {
  onOpenEvent: (slug: string) => void;
  further?: FurtherDates;
}): ReactElement {
  const viewModel = useOccurrencesViewModel(
    useEventsFacade(),
    props.onOpenEvent,
    props.further,
  );
  return <OccurrencesView {...viewModel} />;
}
