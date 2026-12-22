import type { ReactElement } from "react";
import { useCalendarFeedsViewModel } from "../view-models/use-calendar-feeds-view-model";
import { CalendarFeedsView } from "../views/calendar-feeds-view";
import { useEventsFacade } from "./events-facade-context";

/**
 * The caller's personal calendar feed to subscribe to, as a section of
 * the host's screen. Needs events.view.
 */
export function CalendarFeedsSection(): ReactElement {
  const viewModel = useCalendarFeedsViewModel(useEventsFacade());
  return <CalendarFeedsView {...viewModel} />;
}
