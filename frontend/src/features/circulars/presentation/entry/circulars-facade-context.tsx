import {
  createContext,
  type ReactElement,
  type ReactNode,
  useContext,
} from "react";
import type { CircularsFacade } from "../../domain/public-api/circulars-facade";

const CircularsFacadeContext = createContext<CircularsFacade | null>(null);

/**
 * Provides the Circulars facade that app/composition created to the
 * feature's screen (ADR 026).
 */
export function CircularsFacadeProvider(props: {
  facade: CircularsFacade;
  children: ReactNode;
}): ReactElement {
  return (
    <CircularsFacadeContext value={props.facade}>
      {props.children}
    </CircularsFacadeContext>
  );
}

/**
 * The Circulars facade of the surrounding CircularsFacadeProvider.
 */
export function useCircularsFacade(): CircularsFacade {
  const facade = useContext(CircularsFacadeContext);
  if (facade === null) {
    throw new Error("CircularsFacadeProvider is missing above this screen.");
  }
  return facade;
}
