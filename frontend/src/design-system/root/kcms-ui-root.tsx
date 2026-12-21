import { type ReactElement, type ReactNode, useRef } from "react";
import { UNSAFE_PortalProvider } from "react-aria/PortalProvider";
import { I18nProvider } from "react-aria-components";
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
 * locale for everything inside it, and renders overlays such as popovers
 * and dialogs inside itself, so they keep the theme.
 */
export function KcmsUiRoot(props: {
  colorScheme: ColorScheme;
  locale: string;
  children: ReactNode;
}): ReactElement {
  const element = useRef<HTMLDivElement>(null);
  return (
    <I18nProvider locale={props.locale}>
      <div ref={element} className={`${root} ${themeClass(props.colorScheme)}`}>
        <UNSAFE_PortalProvider getContainer={() => element.current}>
          {props.children}
        </UNSAFE_PortalProvider>
      </div>
    </I18nProvider>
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
