import {
  amber,
  green,
  neutral,
  purple,
  red,
  scrim,
} from "../primitives/color.ts";
import { shadowLight } from "../primitives/shadow.ts";
import { chartColorsLight } from "./chart-colors.ts";
import { type ThemeValues, themeIndependentValues } from "./theme-values.ts";

/**
 * The light theme: white cards on a ground of the palest tint of the
 * primary colour, set apart by thin, light edges and soft shadows.
 */
export const light: ThemeValues = {
  ...themeIndependentValues,
  color: {
    ground: neutral[50],
    background: neutral[0],
    surface: neutral[0],
    surfaceRaised: neutral[0],
    surfaceOverlay: neutral[0],
    surfaceMuted: neutral[100],
    surfaceHover: neutral[150],
    onSurface: neutral[950],
    onSurfaceMuted: neutral[600],
    outline: neutral[500],
    outlineSubtle: neutral[200],
    primary: purple[700],
    primaryHover: purple[800],
    onPrimary: neutral[0],
    selected: purple[50],
    selectedHover: purple[100],
    onSelected: purple[800],
    danger: red[700],
    dangerHover: red[800],
    onDanger: neutral[0],
    dangerContainer: red[50],
    onDangerContainer: red[800],
    disabled: neutral[100],
    onDisabled: neutral[450],
    success: green[700],
    onSuccess: neutral[0],
    successContainer: green[50],
    onSuccessContainer: green[800],
    warning: amber[700],
    onWarning: neutral[0],
    warningContainer: amber[50],
    onWarningContainer: amber[800],
    focusRing: purple[600],
    scrim: scrim.soft,
    onScrim: neutral[0],
    overlay: scrim.strong,
    qrModule: neutral[950],
    qrBackground: neutral[0],
  },
  chart: chartColorsLight,
  shadow: {
    s: shadowLight.small,
    m: shadowLight.medium,
    l: shadowLight.large,
  },
};
