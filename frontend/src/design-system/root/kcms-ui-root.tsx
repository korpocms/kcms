import { type ReactElement, type ReactNode, useState } from "react";
import { UNSAFE_PortalProvider } from "react-aria/PortalProvider";
import { I18nProvider, RouterProvider } from "react-aria-components";
import "./fonts.ts";
import "../tokens/global.css.ts";
import { darkTheme, lightTheme, adaptiveTheme } from "../tokens/themes.css.ts";
import { root } from "./kcms-ui-root.css.ts";

/**
 * The theme of the UI: the operating system's preference, or a fixed one.
 */
export type ColorScheme = "system" | "light" | "dark";

/**
 * The root of every UI built with the design system. It sets the theme and the
 * locale for everything inside it, also for hyphenation, and renders overlays such as popovers
 * and dialogs inside itself, so they keep the theme. With navigate, a press
 * on a link of the design system calls it with the link's href instead of
 * loading the page, unless the link opens elsewhere, such as in a new tab
 * or with a modifier key.
 */
export function KcmsUiRoot(props: {
  colorScheme: ColorScheme;
  locale: string;
  navigate?: (href: string) => void;
  children: ReactNode;
}): ReactElement {
  // State, not a ref: an overlay open on the first render asks for its
  // container before the ref is set and would fall back to the body, outside
  // the theme. The state change renders it again, inside the root.
  const [element, setElement] = useState<HTMLDivElement | null>(null);
  const navigate = props.navigate;
  const ui = (
    <I18nProvider locale={props.locale}>
      <div
        ref={setElement}
        lang={props.locale}
        className={`${root} ${themeClass(props.colorScheme)}`}
      >
        <UNSAFE_PortalProvider getContainer={() => element}>
          {props.children}
        </UNSAFE_PortalProvider>
      </div>
    </I18nProvider>
  );
  return navigate === undefined ? (
    ui
  ) : (
    <RouterProvider navigate={(href) => navigate(href)}>{ui}</RouterProvider>
  );
}

function themeClass(colorScheme: ColorScheme): string {
  switch (colorScheme) {
    case "system":
      return adaptiveTheme;
    case "light":
      return lightTheme;
    case "dark":
      return darkTheme;
  }
}
