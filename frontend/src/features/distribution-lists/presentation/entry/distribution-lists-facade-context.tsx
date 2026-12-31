import {
  createContext,
  type ReactElement,
  type ReactNode,
  useContext,
} from "react";
import type { DistributionListsFacade } from "../../domain/public-api/distribution-lists-facade";

const DistributionListsFacadeContext =
  createContext<DistributionListsFacade | null>(null);

/**
 * Provides the DistributionLists facade that app/composition created to
 * the feature's screens (ADR 026).
 */
export function DistributionListsFacadeProvider(props: {
  facade: DistributionListsFacade;
  children: ReactNode;
}): ReactElement {
  return (
    <DistributionListsFacadeContext value={props.facade}>
      {props.children}
    </DistributionListsFacadeContext>
  );
}

/**
 * The DistributionLists facade of the surrounding
 * DistributionListsFacadeProvider.
 */
export function useDistributionListsFacade(): DistributionListsFacade {
  const facade = useContext(DistributionListsFacadeContext);
  if (facade === null) {
    throw new Error(
      "DistributionListsFacadeProvider is missing above this screen.",
    );
  }
  return facade;
}
