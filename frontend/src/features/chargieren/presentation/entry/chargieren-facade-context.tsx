import {
  createContext,
  type ReactElement,
  type ReactNode,
  useContext,
} from "react";
import type { ChargierenFacade } from "../../domain/public-api/chargieren-facade";

const ChargierenFacadeContext = createContext<ChargierenFacade | null>(null);

/**
 * Provides the Chargieren facade that app/composition created to the
 * feature's screens (ADR 026).
 */
export function ChargierenFacadeProvider(props: {
  facade: ChargierenFacade;
  children: ReactNode;
}): ReactElement {
  return (
    <ChargierenFacadeContext value={props.facade}>
      {props.children}
    </ChargierenFacadeContext>
  );
}

/**
 * The Chargieren facade of the surrounding ChargierenFacadeProvider.
 */
export function useChargierenFacade(): ChargierenFacade {
  const facade = useContext(ChargierenFacadeContext);
  if (facade === null) {
    throw new Error("ChargierenFacadeProvider is missing above this screen.");
  }
  return facade;
}
