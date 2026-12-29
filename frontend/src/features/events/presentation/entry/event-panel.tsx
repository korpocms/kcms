import type { ReactNode } from "react";
import { useRead } from "../../../../core/query/public-api/use-read";
import { eventPageRead } from "../view-models/event-queries";
import {
  EVENT_PAGES,
  pageState,
} from "../view-models/use-occurrences-view-model";
import { EventPanelView } from "../views/event-panel-view";
import { useEventsFacade } from "./events-facade-context";

/**
 * The event with the slug in a side panel, as the events page shows it,
 * without the actions that change it; nothing while slug is undefined.
 * onOpenPage opens the page of the event.
 */
export function EventPanel(props: {
  slug: string | undefined;
  onClose: () => void;
  onOpenPage: (slug: string) => void;
}): ReactNode {
  const slug = props.slug;
  const facade = useEventsFacade();
  const page = useRead(slug === undefined ? null : eventPageRead(facade, slug));
  if (slug === undefined) {
    return null;
  }
  return (
    <EventPanelView
      href={`${EVENT_PAGES}${slug}`}
      page={pageState(page)}
      onClose={props.onClose}
      onOpenPage={() => props.onOpenPage(slug)}
    />
  );
}
