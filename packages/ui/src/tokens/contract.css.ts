import { createThemeContract } from "@vanilla-extract/css";

const fontRoles = {
  display: null,
  title: null,
  body: null,
  bodySmall: null,
  label: null,
  eyebrow: null,
};

/**
 * The design tokens: every visual value a component may use, named by its
 * meaning. Each token is a CSS variable whose value the active theme sets
 * (themes.css.ts). Components never use primitives or literal values.
 */
export const vars = createThemeContract({
  color: {
    background: null,
    surface: null,
    surfaceRaised: null,
    onSurface: null,
    onSurfaceMuted: null,
    outline: null,
    primary: null,
    onPrimary: null,
    primaryContainer: null,
    onPrimaryContainer: null,
    danger: null,
    onDanger: null,
    success: null,
    warning: null,
    focusRing: null,
  },
  font: {
    family: { text: null },
    size: fontRoles,
    weight: fontRoles,
    lineHeight: fontRoles,
  },
  space: {
    screen: { compact: null, regular: null, expanded: null },
    element: { compact: null, regular: null, relaxed: null },
    stack: { tight: null, regular: null, loose: null },
  },
  radius: { s: null, m: null, l: null, full: null },
  size: {
    icon: { s: null, m: null, l: null },
    interaction: { regular: null },
  },
  motion: {
    duration: { short: null, medium: null, long: null },
    easing: { standard: null, enter: null },
  },
});
