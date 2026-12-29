import { brand, everyBrand } from "../primitives/brand.ts";
import { amber, green, red, scrim } from "../primitives/color.ts";
import { neutral } from "../primitives/neutral.ts";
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
    primary: brand(700),
    primaryHover: brand(800),
    onPrimary: neutral[0],
    selected: brand(50),
    selectedHover: brand(100),
    onSelected: brand(800),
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
    focusRing: brand(600),
    scrim: scrim.soft,
    onScrim: neutral[0],
    overlay: scrim.strong,
    qrModule: neutral[950],
    qrBackground: neutral[0],
  },
  chart: chartColorsLight,
  swatch: everyBrand(700),
  shadow: {
    s: shadowLight.small,
    m: shadowLight.medium,
    l: shadowLight.large,
  },
};
