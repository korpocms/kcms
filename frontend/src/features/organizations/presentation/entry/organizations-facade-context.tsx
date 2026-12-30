import {
  createContext,
  type ReactElement,
  type ReactNode,
  useContext,
} from "react";
import type { OrganizationsFacade } from "../../domain/public-api/organizations-facade";

const OrganizationsFacadeContext = createContext<OrganizationsFacade | null>(
  null,
);

/**
 * Provides the Organizations facade that app/composition created to the
 * feature's screens (ADR 026).
 */
export function OrganizationsFacadeProvider(props: {
  facade: OrganizationsFacade;
  children: ReactNode;
}): ReactElement {
  return (
    <OrganizationsFacadeContext value={props.facade}>
      {props.children}
    </OrganizationsFacadeContext>
  );
}

/**
 * The Organizations facade of the surrounding OrganizationsFacadeProvider.
 */
export function useOrganizationsFacade(): OrganizationsFacade {
  const facade = useContext(OrganizationsFacadeContext);
  if (facade === null) {
    throw new Error(
      "OrganizationsFacadeProvider is missing above this screen.",
    );
  }
  return facade;
}
