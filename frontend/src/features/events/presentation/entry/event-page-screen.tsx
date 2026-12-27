import type { ReactNode } from "react";
import { useEventPageViewModel } from "../view-models/use-event-page-view-model";
import { EventPageView } from "../views/event-page-view";
import { useEventsFacade } from "./events-facade-context";

/**
 * The page of the event with the slug, or missing when it does not
 * exist or the caller may not see it; onBack leads to the events.
 */
export function EventPageScreen(props: {
  slug: string;
  missing: ReactNode;
  onBack: () => void;
}): ReactNode {
  const viewModel = useEventPageViewModel(useEventsFacade(), props.slug);
  return viewModel === "missing" ? (
    props.missing
  ) : (
    <EventPageView {...viewModel} onBack={props.onBack} />
  );
}
