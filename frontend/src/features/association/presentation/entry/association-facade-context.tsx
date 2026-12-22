import {
  createContext,
  type ReactElement,
  type ReactNode,
  useContext,
} from "react";
import type { AssociationFacade } from "../../domain/public-api/association-facade";

const AssociationFacadeContext = createContext<AssociationFacade | null>(null);

/**
 * Provides the Association facade that app/composition created to the
 * feature's sections (ADR 026).
 */
export function AssociationFacadeProvider(props: {
  facade: AssociationFacade;
  children: ReactNode;
}): ReactElement {
  return (
    <AssociationFacadeContext value={props.facade}>
      {props.children}
    </AssociationFacadeContext>
  );
}

/**
 * The Association facade of the surrounding AssociationFacadeProvider.
 */
export function useAssociationFacade(): AssociationFacade {
  const facade = useContext(AssociationFacadeContext);
  if (facade === null) {
    throw new Error("AssociationFacadeProvider is missing above this section.");
  }
  return facade;
}
