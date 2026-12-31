import { type StyleRule, style, styleVariants } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import { colorTokens } from "../plot/atom-plot.css.ts";
import type { SwatchShapeRole } from "./roles/swatch-shape-role.ts";

const swatch = style({
  display: "inline-block",
  flexShrink: 0,
  verticalAlign: "middle",
});

const shapeStyles: Record<SwatchShapeRole, StyleRule> = {
  line: {
    width: vars.size.icon.s,
    height: vars.border.width.strong,
    borderRadius: vars.radius.full,
  },
  area: {
    width: vars.size.icon.s,
    height: vars.size.icon.s,
    borderRadius: vars.radius.s,
  },
};

export const shapes = styleVariants(shapeStyles, (shape) => [swatch, shape]);

export const colors = styleVariants(colorTokens, (color) => ({
  backgroundColor: color,
}));

// A hatched swatch is drawn as a picture: its square filled with the
// colour, crossed by lines at 45 degrees in the colour of the surface,
// like a hatched mark on the canvas.
export const fills = styleVariants(colorTokens, (color) => ({
  fill: color,
}));

export const hatching = style({
  fill: "none",
  stroke: vars.color.surface,
  strokeWidth: vars.border.width.strong,
});

// The edge of a swatch in a CSS colour: a border, which follows the
// rounded corners of the shape and clips the colour to them.
export const outline = style({
  border: `${vars.border.width.regular} solid ${vars.color.outline}`,
});
