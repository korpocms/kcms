import { assignVars, style } from "@vanilla-extract/css";
import { vars } from "./contract.css.ts";
import { dark } from "./dark.ts";
import { light } from "./light.ts";

const prefersDark = "(prefers-color-scheme: dark)";

/**
 * Sets the tokens of the light theme on an element and its descendants.
 */
export const lightTheme = style({
  vars: assignVars(vars, light),
  colorScheme: "light",
});

/**
 * Sets the tokens of the dark theme on an element and its descendants.
 */
export const darkTheme = style({
  vars: assignVars(vars, dark),
  colorScheme: "dark",
});

/**
 * Follows the operating system: the light theme, or the dark theme when
 * the user prefers a dark colour scheme.
 */
export const adaptiveTheme = style({
  vars: assignVars(vars, light),
  colorScheme: "light dark",
  "@media": {
    [prefersDark]: { vars: assignVars(vars, dark) },
  },
});
