import { type StyleRule, style, styleVariants } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import type { IconColorRole } from "./roles/icon-color-role.ts";
import type { IconSizeRole } from "./roles/icon-size-role.ts";

export const base = style({
  display: "block",
  flexShrink: 0,
});

const sizeStyles: Record<IconSizeRole, StyleRule> = {
  s: { width: vars.size.icon.s, height: vars.size.icon.s },
  m: { width: vars.size.icon.m, height: vars.size.icon.m },
  l: { width: vars.size.icon.l, height: vars.size.icon.l },
};

export const sizes = styleVariants(sizeStyles);

// The glyph is stroked with currentColor, so the colour sets the stroke.
const colorStyles: Record<IconColorRole, StyleRule> = {
  default: { color: vars.color.onSurface },
  muted: { color: vars.color.onSurfaceMuted },
  primary: { color: vars.color.primary },
  danger: { color: vars.color.danger },
  success: { color: vars.color.success },
  warning: { color: vars.color.warning },
  inherit: { color: "inherit" },
};

export const colors = styleVariants(colorStyles);
