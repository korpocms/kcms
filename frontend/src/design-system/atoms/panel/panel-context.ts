import { createContext, useContext } from "react";

/**
 * Whether content is drawn inside a record panel, whose title row already
 * names the record; set by the record panel around its body.
 */
export const InPanelContext = createContext(false);

/**
 * True inside a record panel, such as for a page template that then drops
 * its own header.
 */
export function useIsInPanel(): boolean {
  return useContext(InPanelContext);
}
