import type { ReactElement, ReactNode } from "react";
import {
  actions,
  brand,
  content,
  shell,
  sidebar,
} from "./template-app-shell.css.ts";

/**
 * The frame of the pages of a signed-in app. On wide screens a sidebar
 * shows the app's name at the top, the navigation below it, and actions
 * such as signing out at the bottom, with the content of the page beside
 * it. On narrow screens the sidebar becomes a bar above the content.
 */
export function TemplateAppShell(props: {
  brand: ReactNode;
  navigation: ReactNode;
  actions: ReactNode;
  content: ReactNode;
}): ReactElement {
  return (
    <div className={shell}>
      <div className={sidebar}>
        <div className={brand}>{props.brand}</div>
        <div>{props.navigation}</div>
        <div className={actions}>{props.actions}</div>
      </div>
      <div className={content}>{props.content}</div>
    </div>
  );
}
