import {
  createContext,
  type ReactElement,
  type ReactNode,
  useContext,
} from "react";
import type { WebsiteFacade } from "../../domain/public-api/website-facade";

const WebsiteFacadeContext = createContext<WebsiteFacade | null>(null);

/**
 * Provides the Website facade that app/composition created to the
 * feature's screens (ADR 026).
 */
export function WebsiteFacadeProvider(props: {
  facade: WebsiteFacade;
  children: ReactNode;
}): ReactElement {
  return (
    <WebsiteFacadeContext value={props.facade}>
      {props.children}
    </WebsiteFacadeContext>
  );
}

/**
 * The Website facade of the surrounding WebsiteFacadeProvider.
 */
export function useWebsiteFacade(): WebsiteFacade {
  const facade = useContext(WebsiteFacadeContext);
  if (facade === null) {
    throw new Error("WebsiteFacadeProvider is missing above this screen.");
  }
  return facade;
}
