import {
  createContext,
  type ReactElement,
  type ReactNode,
  useContext,
} from "react";
import type { BirthdaysFacade } from "../../domain/public-api/birthdays-facade";

const BirthdaysFacadeContext = createContext<BirthdaysFacade | null>(null);

/**
 * Provides the Birthdays facade that app/composition created to the
 * feature's entries (ADR 026).
 */
export function BirthdaysFacadeProvider(props: {
  facade: BirthdaysFacade;
  children: ReactNode;
}): ReactElement {
  return (
    <BirthdaysFacadeContext value={props.facade}>
      {props.children}
    </BirthdaysFacadeContext>
  );
}

/**
 * The Birthdays facade of the surrounding BirthdaysFacadeProvider.
 */
export function useBirthdaysFacade(): BirthdaysFacade {
  const facade = useContext(BirthdaysFacadeContext);
  if (facade === null) {
    throw new Error("BirthdaysFacadeProvider is missing above this screen.");
  }
  return facade;
}
