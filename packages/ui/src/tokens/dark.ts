import { amber, green, neutral, purple, red } from "../primitives/color.ts";
import { type ThemeValues, themeIndependentValues } from "./theme-values.ts";

/**
 * The dark theme.
 */
export const dark: ThemeValues = {
  ...themeIndependentValues,
  color: {
    background: neutral[950],
    surface: neutral[900],
    surfaceRaised: neutral[850],
    onSurface: neutral[50],
    onSurfaceMuted: neutral[300],
    outline: neutral[500],
    primary: purple[300],
    onPrimary: purple[950],
    primaryContainer: purple[800],
    onPrimaryContainer: purple[100],
    danger: red[300],
    onDanger: red[950],
    success: green[300],
    warning: amber[300],
    focusRing: purple[300],
  },
};
