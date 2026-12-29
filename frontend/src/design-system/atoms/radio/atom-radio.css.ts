import { style, styleVariants } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const radio = style({
  // Holds the hidden input, which otherwise makes the document scroll.
  position: "relative",
  display: "inline-flex",
  alignItems: "flex-start",
  gap: vars.space.element.compact,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.body,
  fontWeight: vars.font.weight.body,
  lineHeight: vars.font.lineHeight.body,
  color: vars.color.onSurface,
  cursor: "pointer",
  selectors: {
    "&[data-disabled]": {
      color: vars.color.onDisabled,
      cursor: "not-allowed",
    },
  },
});

// As tall as one line of the label, so the circle stays centred on the
// first line when the label wraps.
export const line = style({
  display: "flex",
  alignItems: "center",
  height: "1lh",
  flexShrink: 0,
});

export const circle = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  boxSizing: "border-box",
  width: vars.size.icon.s,
  height: vars.size.icon.s,
  border: `${vars.border.width.regular} solid ${vars.color.outline}`,
  borderRadius: vars.radius.full,
  boxShadow: vars.shadow.s,
  backgroundColor: vars.color.surface,
  color: vars.color.primary,
  transition: `border-color ${vars.motion.duration.short} ${vars.motion.easing.standard}`,
  selectors: {
    [`${radio}[data-hovered] &`]: {
      borderColor: vars.color.onSurfaceMuted,
    },
    [`${radio}[data-selected] &`]: {
      borderColor: vars.color.primary,
    },
    [`${radio}[data-invalid] &`]: {
      borderColor: vars.color.danger,
      color: vars.color.danger,
    },
    [`${radio}[data-focus-visible] &`]: {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: vars.focus.offset,
    },
    [`${radio}[data-disabled] &`]: {
      borderColor: vars.color.onDisabled,
      backgroundColor: vars.color.disabled,
      color: vars.color.onDisabled,
      boxShadow: "none",
    },
  },
  "@media": {
    "(prefers-reduced-motion: reduce)": { transition: "none" },
  },
});

export const dot = style({
  width: "50%",
  height: "50%",
  borderRadius: vars.radius.full,
  backgroundColor: "currentColor",
  visibility: "hidden",
  selectors: {
    [`${radio}[data-selected] &`]: { visibility: "visible" },
  },
});

const swatch = style({
  width: vars.size.icon.m,
  height: vars.size.icon.m,
  borderRadius: vars.radius.s,
  // The colour is the content, so forced colours modes keep it.
  forcedColorAdjust: "none",
});

export const swatches = styleVariants(vars.swatch, (color) => [
  swatch,
  { backgroundColor: color },
]);

export const label = style({
  display: "flex",
  flexDirection: "column",
});

export const description = style({
  fontSize: vars.font.size.bodySmall,
  lineHeight: vars.font.lineHeight.bodySmall,
  color: vars.color.onSurfaceMuted,
  selectors: {
    [`${radio}[data-disabled] &`]: { color: vars.color.onDisabled },
  },
});
