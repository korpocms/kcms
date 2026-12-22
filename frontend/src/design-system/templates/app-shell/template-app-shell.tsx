import type { ReactElement, ReactNode } from "react";
import { AtomFullScreenPanel } from "../../atoms/full-screen-panel/atom-full-screen-panel.tsx";
import {
  actions,
  brand,
  content,
  shell,
  sidebar,
  topBar,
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
 * open; it closes when a link in it is pressed.
 */
export function TemplateAppShell(props: {
  brand: ReactNode;
  navigation: ReactNode;
  actions: ReactNode;
  content: ReactNode;
  menu: {
    readonly label: string;
    readonly closeLabel: string;
    readonly badgeLabel?: string;
    readonly isOpen: boolean;
    readonly onOpenChange: (isOpen: boolean) => void;
  };
}): ReactElement {
  return (
    <div className={shell}>
      <div className={topBar}>
        <div className={brand}>{props.brand}</div>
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
      <div className={sidebar}>
        <div className={brand}>{props.brand}</div>
        <div>{props.navigation}</div>
        <div className={actions}>{props.actions}</div>
      </div>
      <div className={content}>{props.content}</div>
    </div>
  );
}
