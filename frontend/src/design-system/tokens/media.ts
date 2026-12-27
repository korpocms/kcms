import { useCallback, useSyncExternalStore } from "react";
import { themeIndependentValues } from "./theme-values.ts";

// Media queries accept neither CSS variables nor calc() in vanilla-extract,
// so the width is computed from the value behind the token: there the
// content keeps at least the width of the sidebar.
const sidebarWidth = themeIndependentValues.size.content.sidebar;
const twiceTheSidebar = `${Number.parseFloat(sidebarWidth) * 2}${sidebarWidth.replace(/^[\d.]+/, "")}`;

/**
 * The media query of the windows wide enough for the sidebar beside the
 * content; narrower ones, such as a phone's, show panels as sheets.
 */
export const besideTheSidebar = `(min-width: ${twiceTheSidebar})`;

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
