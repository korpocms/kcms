import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// Holds the input and the button with the chevron over its end.
export const control = style({
  position: "relative",
  display: "flex",
  alignItems: "center",
});

export const toggle = style({
  position: "absolute",
  insetInlineEnd: 0,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  width: vars.size.interaction.regular,
  height: "100%",
  padding: 0,
  border: "none",
  background: "none",
  color: vars.color.onSurfaceMuted,
  cursor: "pointer",
  outline: "none",
});

export const chevron = style({
  width: vars.size.icon.s,
  height: vars.size.icon.s,
});

export const popover = style({
  width: "var(--trigger-width)",
  maxHeight: `min(calc(${vars.size.interaction.regular} * 8), var(--visual-viewport-height))`,
  overflowY: "auto",
  padding: vars.space.element.compact,
  backgroundColor: vars.color.surfaceOverlay,
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.m,
  boxShadow: vars.shadow.m,
  outline: "none",
});

export const list = style({ outline: "none" });

// A row of a menu, as in the filter's single choices: label, then tick.
export const option = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: vars.space.element.regular,
  minHeight: vars.size.interaction.regular,
  paddingInline: vars.space.element.compact,
  borderRadius: vars.radius.s,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.body,
  fontWeight: vars.font.weight.body,
  lineHeight: vars.font.lineHeight.body,
  color: vars.color.onSurface,
  cursor: "pointer",
  outline: "none",
  selectors: {
    "&[data-focused], &[data-hovered]": {
      backgroundColor: vars.color.surfaceHover,
    },
  },
});

export const mark = style({
  flexShrink: 0,
  width: vars.size.icon.m,
  height: vars.size.icon.m,
  color: vars.color.primary,
});

// A swatch and the name of an option, side by side.
export const optionLabel = style({
  display: "flex",
  alignItems: "center",
  gap: vars.space.element.compact,
  minWidth: 0,
});

// The border follows the rounded corners and clips the colour to them.
export const swatch = style({
  flexShrink: 0,
  width: vars.size.icon.s,
  height: vars.size.icon.s,
  border: `${vars.border.width.regular} solid ${vars.color.outline}`,
  borderRadius: vars.radius.s,
});

export const swatchMissing = style({ fill: vars.color.surface });

export const swatchHatching = style({
  fill: "none",
  stroke: vars.color.onSurfaceMuted,
  strokeWidth: vars.border.width.regular,
});
