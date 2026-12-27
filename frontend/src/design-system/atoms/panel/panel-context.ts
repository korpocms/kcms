import { createContext, useContext } from "react";

/**
 * The title of the record panel that content is drawn in, or null outside
 * one; set by the record panel around its body.
 */
export const InPanelContext = createContext<string | null>(null);

/**
 * True inside a record panel, such as for a page template that then drops
 * its own header.
 */
export function useIsInPanel(): boolean {
  return useContext(InPanelContext) !== null;
}

/**
 * Whether the record panel around already names text, such as a person's
 * name in its title, so the content need not repeat it.
 */
export function useIsNamedByPanel(text: string): boolean {
  return useContext(InPanelContext) === text;
}
