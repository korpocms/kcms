import { brand, everyBrand } from "../primitives/brand.ts";
import { amber, green, red, scrim } from "../primitives/color.ts";
import { neutral } from "../primitives/neutral.ts";
import { shadowDark } from "../primitives/shadow.ts";
import { chartColorsDark } from "./chart-colors.ts";
import { type ThemeValues, themeIndependentValues } from "./theme-values.ts";

/**
 * The dark theme: a near-black ground, cards and layers that rise from it
 * in small steps of lighter grey, off-white text, and colours toned down
 * so nothing glows.
 */
export const dark: ThemeValues = {
  ...themeIndependentValues,
  color: {
    ground: neutral[950],
    background: neutral[925],
    surface: neutral[925],
    surfaceRaised: neutral[900],
    surfaceOverlay: neutral[900],
    surfaceMuted: neutral[900],
    surfaceHover: neutral[850],
    onSurface: neutral[100],
    onSurfaceMuted: neutral[400],
    outline: neutral[500],
    outlineSubtle: neutral[800],
    primary: brand(300),
    primaryHover: brand(200),
    onPrimary: brand(950),
    selected: brand(950),
    selectedHover: brand(900),
    onSelected: brand(200),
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
    focusRing: brand(300),
    scrim: scrim.strong,
    onScrim: neutral[0],
    overlay: scrim.strong,
    qrModule: neutral[950],
    qrBackground: neutral[0],
  },
  chart: chartColorsDark,
  swatch: everyBrand(300),
  shadow: {
    s: shadowDark.small,
    m: shadowDark.medium,
    l: shadowDark.large,
  },
};
