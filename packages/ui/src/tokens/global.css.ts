import { assignVars, globalStyle } from "@vanilla-extract/css";
import { vars } from "./contract.css.ts";
import { dark } from "./dark.ts";
import { light } from "./light.ts";

/**
 * A minimal reset. The document follows the operating system's colour
 * scheme, so the page around the root element matches the system theme;
 * the root element sets the theme of the UI itself.
 */
globalStyle(":root", {
  vars: assignVars(vars, light),
  colorScheme: "light dark",
  "@media": {
    "(prefers-color-scheme: dark)": { vars: assignVars(vars, dark) },
  },
});

globalStyle("*, *::before, *::after", {
  boxSizing: "border-box",
});

globalStyle("body", {
  margin: 0,
  fontFamily: vars.font.family.text,
  backgroundColor: vars.color.background,
  color: vars.color.onSurface,
});
