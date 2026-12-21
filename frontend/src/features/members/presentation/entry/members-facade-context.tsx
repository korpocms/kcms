import {
  createContext,
  type ReactElement,
  type ReactNode,
  useContext,
} from "react";
import type { MembersFacade } from "../../domain/public-api/members-facade";

const MembersFacadeContext = createContext<MembersFacade | null>(null);

/**
 * Provides the Members facade that app/composition created to the
 * feature's screens (ADR 026).
 */
export function MembersFacadeProvider(props: {
  facade: MembersFacade;
  children: ReactNode;
}): ReactElement {
  return (
    <MembersFacadeContext value={props.facade}>
      {props.children}
    </MembersFacadeContext>
  );
}

/**
 * The Members facade of the surrounding MembersFacadeProvider.
 */
export function useMembersFacade(): MembersFacade {
  const facade = useContext(MembersFacadeContext);
  if (facade === null) {
    throw new Error("MembersFacadeProvider is missing above this screen.");
  }
  return facade;
}
