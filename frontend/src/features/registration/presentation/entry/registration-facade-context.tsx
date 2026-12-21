import {
  createContext,
  type ReactElement,
  type ReactNode,
  useContext,
} from "react";
import type { RegistrationFacade } from "../../domain/public-api/registration-facade";

const RegistrationFacadeContext = createContext<RegistrationFacade | null>(
  null,
);

/**
 * Provides the Registration facade that app/composition created to the
 * feature's screens (ADR 026).
 */
export function RegistrationFacadeProvider(props: {
  facade: RegistrationFacade;
  children: ReactNode;
}): ReactElement {
  return (
    <RegistrationFacadeContext value={props.facade}>
      {props.children}
    </RegistrationFacadeContext>
  );
}

/**
 * The Registration facade of the surrounding RegistrationFacadeProvider.
 */
export function useRegistrationFacade(): RegistrationFacade {
  const facade = useContext(RegistrationFacadeContext);
  if (facade === null) {
    throw new Error("RegistrationFacadeProvider is missing above this screen.");
  }
  return facade;
}
