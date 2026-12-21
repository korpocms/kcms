import {
  createContext,
  type ReactElement,
  type ReactNode,
  useContext,
} from "react";
import type { AccessFacade } from "../../domain/public-api/access-facade";

const AccessFacadeContext = createContext<AccessFacade | null>(null);

/**
 * Provides the Access facade that app/composition created to the
 * feature's screens (ADR 026).
 */
export function AccessFacadeProvider(props: {
  facade: AccessFacade;
  children: ReactNode;
}): ReactElement {
  return (
    <AccessFacadeContext value={props.facade}>
      {props.children}
    </AccessFacadeContext>
  );
}

/**
 * The Access facade of the surrounding AccessFacadeProvider.
 */
export function useAccessFacade(): AccessFacade {
  const facade = useContext(AccessFacadeContext);
  if (facade === null) {
    throw new Error("AccessFacadeProvider is missing above this screen.");
  }
  return facade;
}
