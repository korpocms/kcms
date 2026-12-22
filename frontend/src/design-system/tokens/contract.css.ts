import { createThemeContract } from "@vanilla-extract/css";

const fontRoles = {
  display: null,
  heading: null,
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
    surfaceOverlay: null,
    surfaceMuted: null,
    surfaceHover: null,
    onSurface: null,
    onSurfaceMuted: null,
    outline: null,
    outlineSubtle: null,
    primary: null,
    primaryHover: null,
    onPrimary: null,
    selected: null,
    selectedHover: null,
    onSelected: null,
    danger: null,
    dangerHover: null,
    onDanger: null,
    dangerContainer: null,
    onDangerContainer: null,
    disabled: null,
    onDisabled: null,
    success: null,
    onSuccess: null,
    successContainer: null,
    onSuccessContainer: null,
    warning: null,
    warningContainer: null,
    onWarningContainer: null,
    focusRing: null,
    scrim: null,
  },
  shadow: { s: null, m: null, l: null },
  font: {
    family: { text: null, mono: null },
    size: fontRoles,
    weight: fontRoles,
    lineHeight: fontRoles,
  },
  space: {
    screen: { compact: null, regular: null, expanded: null },
    element: { compact: null, regular: null, relaxed: null, spacious: null },
    stack: { tight: null, regular: null, loose: null },
  },
  radius: { s: null, m: null, l: null, full: null },
  border: { width: { regular: null, strong: null } },
  focus: { width: null, offset: null },
  size: {
    icon: { s: null, m: null, l: null },
    interaction: { compact: null, regular: null, touch: null },
    content: { narrow: null, regular: null, wide: null, sidebar: null },
    menu: { minWidth: null },
    avatar: null,
    avatarLarge: null,
    page: { minHeight: null },
  },
  motion: {
    duration: { short: null, medium: null, long: null, loop: null },
    easing: { standard: null, enter: null, linear: null },
  },
});
