import {
  amber,
  green,
  neutral,
  purple,
  red,
  scrim,
} from "../primitives/color.ts";
import { shadowDark } from "../primitives/shadow.ts";
import { chartColorsDark } from "./chart-colors.ts";
import { type ThemeValues, themeIndependentValues } from "./theme-values.ts";

/**
 * The dark theme: a near-black page, layers that rise in small steps of
 * lighter grey, off-white text, and colours toned down so nothing glows.
 */
export const dark: ThemeValues = {
  ...themeIndependentValues,
  color: {
    background: neutral[950],
    surface: neutral[950],
    surfaceRaised: neutral[925],
    surfaceOverlay: neutral[900],
    surfaceMuted: neutral[925],
    surfaceHover: neutral[850],
    onSurface: neutral[100],
    onSurfaceMuted: neutral[400],
    outline: neutral[500],
    outlineSubtle: neutral[800],
    primary: purple[300],
    primaryHover: purple[200],
    onPrimary: purple[950],
    selected: purple[950],
    selectedHover: purple[900],
    onSelected: purple[200],
    danger: red[400],
    dangerHover: red[300],
    onDanger: red[950],
    dangerContainer: red[950],
    onDangerContainer: red[200],
    disabled: neutral[850],
    onDisabled: neutral[500],
    success: green[400],
    onSuccess: green[950],
    successContainer: green[950],
    onSuccessContainer: green[200],
    warning: amber[400],
    onWarning: amber[950],
    warningContainer: amber[950],
    onWarningContainer: amber[200],
    focusRing: purple[300],
    scrim: scrim.strong,
    onScrim: neutral[0],
    qrModule: neutral[950],
    qrBackground: neutral[0],
  },
  chart: chartColorsDark,
  shadow: {
    s: shadowDark.small,
    m: shadowDark.medium,
    l: shadowDark.large,
  },
};
