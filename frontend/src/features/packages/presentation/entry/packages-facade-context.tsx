import {
  createContext,
  type ReactElement,
  type ReactNode,
  useContext,
} from "react";
import type { PackagesFacade } from "../../domain/public-api/packages-facade";

const PackagesFacadeContext = createContext<PackagesFacade | null>(null);

/**
 * Provides the Packages facade that app/composition created to the
 * feature's screen (ADR 026).
 */
export function PackagesFacadeProvider(props: {
  facade: PackagesFacade;
  children: ReactNode;
}): ReactElement {
  return (
    <PackagesFacadeContext value={props.facade}>
      {props.children}
    </PackagesFacadeContext>
  );
}

/**
 * The Packages facade of the surrounding PackagesFacadeProvider.
 */
export function usePackagesFacade(): PackagesFacade {
  const facade = useContext(PackagesFacadeContext);
  if (facade === null) {
    throw new Error("PackagesFacadeProvider is missing above this screen.");
  }
  return facade;
}
