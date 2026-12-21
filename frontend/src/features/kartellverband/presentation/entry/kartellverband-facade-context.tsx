import {
  createContext,
  type ReactElement,
  type ReactNode,
  useContext,
} from "react";
import type { KartellverbandFacade } from "../../domain/public-api/kartellverband-facade";

const KartellverbandFacadeContext = createContext<KartellverbandFacade | null>(
  null,
);

/**
 * Provides the Kartellverband facade that app/composition created to the
 * feature's screens (ADR 026).
 */
export function KartellverbandFacadeProvider(props: {
  facade: KartellverbandFacade;
  children: ReactNode;
}): ReactElement {
  return (
    <KartellverbandFacadeContext value={props.facade}>
      {props.children}
    </KartellverbandFacadeContext>
  );
}

/**
 * The Kartellverband facade of the surrounding KartellverbandFacadeProvider.
 */
export function useKartellverbandFacade(): KartellverbandFacade {
  const facade = useContext(KartellverbandFacadeContext);
  if (facade === null) {
    throw new Error(
      "KartellverbandFacadeProvider is missing above this screen.",
    );
  }
  return facade;
}
