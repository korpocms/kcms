import { type StyleRule, style, styleVariants } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import type { ColourBandSizeRole } from "./roles/colour-band-size-role.ts";

// A band is 2.2 times as high as it is wide, like a ribbon worn across
// the chest; the viewBox in atom-colour-band.tsx has the same proportion,
// so the stripes are never stretched.
const band = style({
  display: "inline-block",
  flexShrink: 0,
  verticalAlign: "middle",
  aspectRatio: "5 / 11",
  overflow: "visible",
});

// The heights: s matches a large icon, to stand beside a name in a list;
// m matches a regular control; l matches an avatar, to stand on a card.
const sizeStyles: Record<ColourBandSizeRole, StyleRule> = {
  s: { height: vars.size.icon.l },
  m: { height: vars.size.interaction.regular },
  l: { height: vars.size.avatar },
};

export const sizes = styleVariants(sizeStyles, (size) => [band, size]);

// A stripe without a drawing colour shows the surface crossed by lines.
export const missing = style({
  fill: vars.color.surface,
});

export const hatching = style({
  fill: "none",
  stroke: vars.color.onSurfaceMuted,
  strokeWidth: vars.border.width.regular,
});

// The outline keeps a white stripe visible on a white surface; its width
// stays the same at every size.
export const outline = style({
  fill: "none",
  stroke: vars.color.outline,
  strokeWidth: vars.border.width.regular,
});
