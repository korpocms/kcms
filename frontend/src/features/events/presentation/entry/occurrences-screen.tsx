import type { ReactElement } from "react";
import { useOccurrencesViewModel } from "../view-models/use-occurrences-view-model";
import type { FurtherDates } from "../view-models/further-dates";
import { type FurtherFilter, OccurrencesView } from "../views/occurrences-view";
import { useEventsFacade } from "./events-facade-context";

export type { FurtherDates, FurtherFilter };

/**
 * The events of the Verbindung as a list or calendar, for everybody who
 * may see events; internal ones only with events.internal.view.
 * onOpenEvent opens the page of the event with the slug. further shows
 * dates of another feature among the events.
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
