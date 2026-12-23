import {
  createContext,
  type ReactElement,
  type ReactNode,
  useContext,
} from "react";
import type { OmnisearchFacade } from "../../domain/public-api/omnisearch-facade";

const OmnisearchFacadeContext = createContext<OmnisearchFacade | null>(null);

/**
 * Provides the Omnisearch facade that app/composition created to the
 * feature's entries (ADR 026).
 */
export function OmnisearchFacadeProvider(props: {
  facade: OmnisearchFacade;
  children: ReactNode;
}): ReactElement {
  return (
    <OmnisearchFacadeContext value={props.facade}>
      {props.children}
    </OmnisearchFacadeContext>
  );
}

/**
 * The Omnisearch facade of the surrounding OmnisearchFacadeProvider.
 */
export function useOmnisearchFacade(): OmnisearchFacade {
  const facade = useContext(OmnisearchFacadeContext);
  if (facade === null) {
    throw new Error("OmnisearchFacadeProvider is missing above this screen.");
  }
  return facade;
}
