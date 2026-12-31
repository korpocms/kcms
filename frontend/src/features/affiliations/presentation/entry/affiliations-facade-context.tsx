import {
  createContext,
  type ReactElement,
  type ReactNode,
  useContext,
} from "react";
import type { AffiliationsFacade } from "../../domain/public-api/affiliations-facade";

const AffiliationsFacadeContext = createContext<AffiliationsFacade | null>(
  null,
);

/**
 * Provides the Affiliations facade that app/composition created to the
 * feature's screens (ADR 026).
 */
export function AffiliationsFacadeProvider(props: {
  facade: AffiliationsFacade;
  children: ReactNode;
}): ReactElement {
  return (
    <AffiliationsFacadeContext value={props.facade}>
      {props.children}
    </AffiliationsFacadeContext>
  );
}

/**
 * The Affiliations facade of the surrounding AffiliationsFacadeProvider.
 */
export function useAffiliationsFacade(): AffiliationsFacade {
  const facade = useContext(AffiliationsFacadeContext);
  if (facade === null) {
    throw new Error("AffiliationsFacadeProvider is missing above this screen.");
  }
  return facade;
}
