import {
  createContext,
  type ReactElement,
  type ReactNode,
  useContext,
} from "react";
import type { InstallationFacade } from "../../domain/public-api/installation-facade";

const InstallationFacadeContext = createContext<InstallationFacade | null>(
  null,
);

/**
 * Provides the Installation facade that app/composition created to the
 * feature's screens (ADR 026).
 */
export function InstallationFacadeProvider(props: {
  facade: InstallationFacade;
  children: ReactNode;
}): ReactElement {
  return (
    <InstallationFacadeContext value={props.facade}>
      {props.children}
    </InstallationFacadeContext>
  );
}

/**
 * The Installation facade of the surrounding InstallationFacadeProvider.
 */
export function useInstallationFacade(): InstallationFacade {
  const facade = useContext(InstallationFacadeContext);
  if (facade === null) {
    throw new Error("InstallationFacadeProvider is missing above this screen.");
  }
  return facade;
}
