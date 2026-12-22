import type { ReactElement } from "react";
import { useEventsViewModel } from "../view-models/use-events-view-model";
import { EventsView } from "../views/events-view";
import { useEventsFacade } from "./events-facade-context";

/**
 * The event administration. Needs events.manage to change events.
 */
export function EventsScreen(): ReactElement {
  const viewModel = useEventsViewModel(useEventsFacade());
  return <EventsView {...viewModel} />;
}
