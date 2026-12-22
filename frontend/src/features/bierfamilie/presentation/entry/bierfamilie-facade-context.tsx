import {
  createContext,
  type ReactElement,
  type ReactNode,
  useContext,
} from "react";
import type { BierfamilieFacade } from "../../domain/public-api/bierfamilie-facade";

const BierfamilieFacadeContext = createContext<BierfamilieFacade | null>(null);

/**
 * Provides the Bierfamilie facade that app/composition created to the
 * feature's screens (ADR 026).
 */
export function BierfamilieFacadeProvider(props: {
  facade: BierfamilieFacade;
  children: ReactNode;
}): ReactElement {
  return (
    <BierfamilieFacadeContext value={props.facade}>
      {props.children}
    </BierfamilieFacadeContext>
  );
}

/**
 * The Bierfamilie facade of the surrounding BierfamilieFacadeProvider.
 */
export function useBierfamilieFacade(): BierfamilieFacade {
  const facade = useContext(BierfamilieFacadeContext);
  if (facade === null) {
    throw new Error("BierfamilieFacadeProvider is missing above this screen.");
  }
  return facade;
}
