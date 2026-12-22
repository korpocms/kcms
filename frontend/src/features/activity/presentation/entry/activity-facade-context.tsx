import {
  createContext,
  type ReactElement,
  type ReactNode,
  useContext,
} from "react";
import type { ActivityFacade } from "../../domain/public-api/activity-facade";

const ActivityFacadeContext = createContext<ActivityFacade | null>(null);

/**
 * Provides the Activity facade that app/composition created to the
 * feature's screens (ADR 026).
 */
export function ActivityFacadeProvider(props: {
  facade: ActivityFacade;
  children: ReactNode;
}): ReactElement {
  return (
    <ActivityFacadeContext value={props.facade}>
      {props.children}
    </ActivityFacadeContext>
  );
}

/**
 * The Activity facade of the surrounding ActivityFacadeProvider.
 */
export function useActivityFacade(): ActivityFacade {
  const facade = useContext(ActivityFacadeContext);
  if (facade === null) {
    throw new Error("ActivityFacadeProvider is missing above this screen.");
  }
  return facade;
}
