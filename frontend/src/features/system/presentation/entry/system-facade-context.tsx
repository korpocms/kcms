import {
  createContext,
  type ReactElement,
  type ReactNode,
  useContext,
} from "react";
import type { SystemFacade } from "../../domain/public-api/system-facade";

const SystemFacadeContext = createContext<SystemFacade | null>(null);

/**
 * Provides the System facade that app/composition created to the
 * feature's sections (ADR 026).
 */
export function SystemFacadeProvider(props: {
  facade: SystemFacade;
  children: ReactNode;
}): ReactElement {
  return (
    <SystemFacadeContext value={props.facade}>
      {props.children}
    </SystemFacadeContext>
  );
}

/**
 * The System facade of the surrounding SystemFacadeProvider.
 */
export function useSystemFacade(): SystemFacade {
  const facade = useContext(SystemFacadeContext);
  if (facade === null) {
    throw new Error("SystemFacadeProvider is missing above this section.");
  }
  return facade;
}
