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
    surfaceHover: neutral[100],
    onSurface: neutral[900],
    onSurfaceMuted: neutral[600],
    outline: neutral[500],
    primary: purple[700],
    primaryHover: purple[800],
    onPrimary: neutral[0],
    primaryContainer: purple[100],
    primaryContainerHover: purple[200],
    onPrimaryContainer: purple[900],
    danger: red[700],
    dangerHover: red[800],
    onDanger: neutral[0],
    disabled: neutral[100],
    onDisabled: neutral[500],
    success: green[700],
    warning: amber[700],
    focusRing: purple[600],
    scrim: `color-mix(in srgb, ${neutral[900]} 45%, transparent)`,
  },
};
