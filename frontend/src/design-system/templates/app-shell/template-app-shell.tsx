import {
  type ReactElement,
  type ReactNode,
  useCallback,
  useSyncExternalStore,
} from "react";
import { AtomFullScreenPanel } from "../../atoms/full-screen-panel/atom-full-screen-panel.tsx";
import {
  actions,
  besideTheSidebar,
  brand,
  content,
  search,
  shell,
  sidebar,
  topBar,
  topBarEnd,
} from "./template-app-shell.css.ts";

/**
 * The frame of the pages of a signed-in app. Where the content keeps at
 * least the width of the sidebar beside it, a sidebar shows the app's
 * name at the top, the navigation below it, and actions such as signing
 * out at the bottom, with the content of the page beside it. On a phone,
 * narrower than that, a top bar above the content shows the app's name
 * and a menu button instead; the menu opens over the whole screen with
 * the navigation and the actions. menu names the button and the menu,
 * with badgeLabel when something waits in it, and controls whether it is
 * open; it closes when a link in it is pressed. search, such as a button
 * that opens a search, sits in the sidebar between the name and the
 * navigation, and on a phone in the top bar before the menu button. It
 * is rendered once, in the place that fits the width of the window, so
 * what it opens, such as a dialog, exists only once.
 */
export function TemplateAppShell(props: {
  brand: ReactNode;
  navigation: ReactNode;
  actions: ReactNode;
  content: ReactNode;
  search?: ReactNode;
  menu: {
    readonly label: string;
    readonly closeLabel: string;
    readonly badgeLabel?: string;
    readonly isOpen: boolean;
    readonly onOpenChange: (isOpen: boolean) => void;
  };
}): ReactElement {
  const isBesideTheSidebar = useMediaQuery(besideTheSidebar);
  const searchSlot =
    props.search === undefined ? null : (
      <div className={search}>{props.search}</div>
    );
  return (
    <div className={shell}>
      <div className={topBar}>
        <div className={brand}>{props.brand}</div>
        <div className={topBarEnd}>
          {isBesideTheSidebar ? null : searchSlot}
          <AtomFullScreenPanel
            label={props.menu.label}
            closeLabel={props.menu.closeLabel}
            badgeLabel={props.menu.badgeLabel}
            isOpen={props.menu.isOpen}
            onOpenChange={props.menu.onOpenChange}
            header={props.brand}
            footer={props.actions}
          >
            {props.navigation}
          </AtomFullScreenPanel>
        </div>
      </div>
      <div className={sidebar}>
        <div className={brand}>{props.brand}</div>
        {isBesideTheSidebar ? searchSlot : null}
        <div>{props.navigation}</div>
        <div className={actions}>{props.actions}</div>
      </div>
      <div className={content}>{props.content}</div>
    </div>
  );
}

/**
 * Whether the window matches the media query, following its changes.
 */
function useMediaQuery(query: string): boolean {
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
