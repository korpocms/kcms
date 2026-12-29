import {
  createContext,
  type ReactElement,
  type ReactNode,
  useContext,
} from "react";
import type { PagesFacade } from "../../domain/public-api/pages-facade";

const PagesFacadeContext = createContext<PagesFacade | null>(null);

/**
 * Provides the Pages facade that app/composition created to the
 * feature's screens (ADR 026).
 */
export function PagesFacadeProvider(props: {
  facade: PagesFacade;
  children: ReactNode;
}): ReactElement {
  return (
    <PagesFacadeContext value={props.facade}>
      {props.children}
    </PagesFacadeContext>
  );
}

/**
 * The Pages facade of the surrounding PagesFacadeProvider.
 */
export function usePagesFacade(): PagesFacade {
  const facade = useContext(PagesFacadeContext);
  if (facade === null) {
    throw new Error("PagesFacadeProvider is missing above this screen.");
  }
  return facade;
}
