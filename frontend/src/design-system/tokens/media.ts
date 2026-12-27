import { useCallback, useSyncExternalStore } from "react";
import { themeIndependentValues } from "./theme-values.ts";

// Media queries accept neither CSS variables nor calc() in vanilla-extract,
// so the width is computed from the values behind the tokens, which share
// one unit: there the content keeps at least a narrow column beside the
// sidebar, as a narrower one would squeeze its text and pictures.
const { content } = themeIndependentValues.size;
const sidebarAndColumn = `${Number.parseFloat(content.sidebar) + Number.parseFloat(content.narrow)}${content.sidebar.replace(/^[\d.]+/, "")}`;

/**
 * The media query of the windows wide enough for the sidebar beside the
 * content; narrower ones, such as a phone's, show the navigation behind a
 * menu and panels as sheets.
 */
export const besideTheSidebar = `(min-width: ${sidebarAndColumn})`;

/**
 * Whether the window matches the media query, following its changes.
 */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
  );
}
