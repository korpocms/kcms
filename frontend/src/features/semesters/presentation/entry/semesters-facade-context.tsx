import {
  createContext,
  type ReactElement,
  type ReactNode,
  useContext,
} from "react";
import type { SemestersFacade } from "../../domain/public-api/semesters-facade";

const SemestersFacadeContext = createContext<SemestersFacade | null>(null);

/**
 * Provides the Semesters facade that app/composition created to the
 * feature's screens (ADR 026).
 */
export function SemestersFacadeProvider(props: {
  facade: SemestersFacade;
  children: ReactNode;
}): ReactElement {
  return (
    <SemestersFacadeContext value={props.facade}>
      {props.children}
    </SemestersFacadeContext>
  );
}

/**
 * The Semesters facade of the surrounding SemestersFacadeProvider.
 */
export function useSemestersFacade(): SemestersFacade {
  const facade = useContext(SemestersFacadeContext);
  if (facade === null) {
    throw new Error("SemestersFacadeProvider is missing above this screen.");
  }
  return facade;
}
