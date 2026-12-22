import {
  createContext,
  type ReactElement,
  type ReactNode,
  useContext,
} from "react";
import type { NotfallkontakteFacade } from "../../domain/public-api/notfallkontakte-facade";

const NotfallkontakteFacadeContext =
  createContext<NotfallkontakteFacade | null>(null);

/**
 * Provides the Notfallkontakte facade that app/composition created to the
 * feature's screens (ADR 026).
 */
export function NotfallkontakteFacadeProvider(props: {
  facade: NotfallkontakteFacade;
  children: ReactNode;
}): ReactElement {
  return (
    <NotfallkontakteFacadeContext value={props.facade}>
      {props.children}
    </NotfallkontakteFacadeContext>
  );
}

/**
 * The Notfallkontakte facade of the surrounding
 * NotfallkontakteFacadeProvider.
 */
export function useNotfallkontakteFacade(): NotfallkontakteFacade {
  const facade = useContext(NotfallkontakteFacadeContext);
  if (facade === null) {
    throw new Error(
      "NotfallkontakteFacadeProvider is missing above this screen.",
    );
  }
  return facade;
}
