import type { ReactElement } from "react";
import { useSemesterEventsViewModel } from "../view-models/use-semester-events-view-model";
import { SemesterEventsView } from "../views/semester-events-view";
import { useEventsFacade } from "./events-facade-context";

/**
 * The Events section of a semester's page: the events the caller sees
 * that took place from from to before to, each YYYY-MM-DD, up to
 * yesterday.
 */
export function SemesterEventsSection(props: {
  from: string;
  to: string;
}): ReactElement {
  return (
    <SemesterEventsView
      state={useSemesterEventsViewModel(
        useEventsFacade(),
        props.from,
        props.to,
      )}
    />
  );
}
