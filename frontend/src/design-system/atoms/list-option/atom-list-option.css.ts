import { style, styleVariants } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import { colorTokens } from "../plot/atom-plot.css.ts";

export const option = style({
  display: "flex",
  alignItems: "flex-start",
  gap: vars.space.element.compact,
  width: "100%",
  minWidth: 0,
  minHeight: vars.size.interaction.regular,
  margin: 0,
  paddingBlock: vars.space.stack.regular,
  paddingInline: vars.space.element.regular,
  // A transparent border keeps the edge visible in forced colours modes.
  border: `${vars.border.width.regular} solid transparent`,
  borderRadius: vars.radius.m,
  backgroundColor: "transparent",
  color: vars.color.onSurface,
  fontFamily: vars.font.family.text,
  textAlign: "start",
  cursor: "pointer",
  outline: "none",
  transition: `background-color ${vars.motion.duration.short} ${vars.motion.easing.standard}`,
  selectors: {
    "&:hover": { backgroundColor: vars.color.surfaceHover },
    // Drawn inside the edge, so the next entry does not cover it.
    "&:focus-visible": {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: `calc(${vars.focus.width} * -1)`,
    },
  },
  "@media": {
    "(prefers-reduced-motion: reduce)": { transition: "none" },
  },
});

export const selected = style({
  backgroundColor: vars.color.selected,
  color: vars.color.onSelected,
  selectors: {
    "&:hover": { backgroundColor: vars.color.selectedHover },
  },
});

// A tinted entry, such as the series of a chart, shows a dimmed version
// of its colour while the pointer rests on it or it has the keyboard
// focus, unless it is selected, which keeps its own tint. Forced colours
// modes drop the background, so the edge shows it there.
export const tints = styleVariants(colorTokens, (color) => ({
  selectors: {
    "&:not([aria-current]):hover, &:not([aria-current]):focus-visible": {
      backgroundColor: `color-mix(in oklab, ${color} 20%, ${vars.color.surfaceHover})`,
    },
  },
  "@media": {
    "(forced-colors: active)": {
      selectors: {
        "&:hover, &:focus-visible": { borderColor: "Highlight" },
      },
    },
  },
}));

export const label = style({
  maxWidth: "100%",
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
  fontSize: vars.font.size.label,
  fontWeight: vars.font.weight.label,
  lineHeight: vars.font.lineHeight.label,
});

// Muted, except on the selected entry, which keeps one colour so its
// text stays readable on the tint.
export const detail = style({
  maxWidth: "100%",
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
  color: vars.color.onSurfaceMuted,
  fontSize: vars.font.size.bodySmall,
  fontWeight: vars.font.weight.bodySmall,
  lineHeight: vars.font.lineHeight.bodySmall,
  selectors: {
    [`${selected} &`]: { color: "inherit" },
  },
});

export const text = style({
  display: "flex",
  flexDirection: "column",
  alignItems: "flex-start",
  flex: 1,
  minWidth: 0,
});

// As tall as the first line, so a mark such as a swatch stands centred
// beside it: an empty character gives the line its height.
export const start = style({
  display: "flex",
  alignItems: "center",
  flexShrink: 0,
  fontSize: vars.font.size.label,
  lineHeight: vars.font.lineHeight.label,
  selectors: {
    "&::before": { content: '"\\200b"' },
  },
});

export const end = style({
  display: "flex",
  flexShrink: 0,
  gap: vars.space.element.compact,
});

export const struck = style({ textDecorationLine: "line-through" });
