import {
  createContext,
  type ReactElement,
  type ReactNode,
  useContext,
} from "react";
import type { EventsFacade } from "../../domain/public-api/events-facade";

const EventsFacadeContext = createContext<EventsFacade | null>(null);

/**
 * Provides the Events facade that app/composition created to the
 * feature's screens (ADR 026).
 */
export function EventsFacadeProvider(props: {
  facade: EventsFacade;
  children: ReactNode;
}): ReactElement {
  return (
    <EventsFacadeContext value={props.facade}>
      {props.children}
    </EventsFacadeContext>
  );
}

/**
 * The Events facade of the surrounding EventsFacadeProvider.
 */
export function useEventsFacade(): EventsFacade {
  const facade = useContext(EventsFacadeContext);
  if (facade === null) {
    throw new Error("EventsFacadeProvider is missing above this screen.");
  }
  return facade;
}
