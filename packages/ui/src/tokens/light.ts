import { amber, green, neutral, purple, red } from "../primitives/color.ts";
import { type ThemeValues, themeIndependentValues } from "./theme-values.ts";

/**
 * The light theme.
 */
export const light: ThemeValues = {
  ...themeIndependentValues,
  color: {
    background: neutral[50],
    surface: neutral[0],
    surfaceRaised: neutral[0],
    onSurface: neutral[900],
    onSurfaceMuted: neutral[600],
    outline: neutral[500],
    primary: purple[700],
    onPrimary: neutral[0],
    primaryContainer: purple[100],
    onPrimaryContainer: purple[900],
    danger: red[700],
    onDanger: neutral[0],
    success: green[700],
    warning: amber[700],
    focusRing: purple[600],
  },
};
