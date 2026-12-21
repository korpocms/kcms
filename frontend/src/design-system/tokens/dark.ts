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
    surfaceHover: neutral[800],
    onSurface: neutral[50],
    onSurfaceMuted: neutral[300],
    outline: neutral[500],
    primary: purple[300],
    primaryHover: purple[200],
    onPrimary: purple[950],
    primaryContainer: purple[800],
    primaryContainerHover: purple[700],
    onPrimaryContainer: purple[100],
    danger: red[300],
    dangerHover: red[200],
    onDanger: red[950],
    disabled: neutral[800],
    onDisabled: neutral[400],
    success: green[300],
    warning: amber[300],
    focusRing: purple[300],
    scrim: `color-mix(in srgb, ${neutral[950]} 70%, transparent)`,
  },
};
