import type { ReactElement, ReactNode } from "react";
import {
  actions,
  bar,
  brand,
  content,
  navigation,
  shell,
} from "./template-app-shell.css.ts";

/**
 * The frame of the pages of a signed-in app: a bar with the app's name
 * and actions such as signing out, the navigation below them, and the
 * content of the page underneath.
 */
export function TemplateAppShell(props: {
  brand: ReactNode;
  navigation: ReactNode;
  actions: ReactNode;
  content: ReactNode;
}): ReactElement {
  return (
    <div className={shell}>
      <div className={bar}>
        <div className={brand}>{props.brand}</div>
        <div className={navigation}>{props.navigation}</div>
        <div className={actions}>{props.actions}</div>
      </div>
      <div className={content}>{props.content}</div>
    </div>
  );
}
