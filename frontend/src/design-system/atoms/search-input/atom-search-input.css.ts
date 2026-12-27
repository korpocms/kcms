import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const group = style({
  display: "flex",
  alignItems: "center",
  gap: vars.space.stack.tight,
  width: "100%",
  minHeight: vars.size.interaction.regular,
  paddingInline: vars.space.element.regular,
  // Filled instead of outlined, so a search reads as part of the page
  // rather than a form; the magnifier says what it is. The transparent
  // border keeps its edge in forced colours modes.
  border: `${vars.border.width.regular} solid transparent`,
  borderRadius: vars.radius.m,
  backgroundColor: vars.color.surfaceMuted,
  color: vars.color.onSurface,
  transition: `background-color ${vars.motion.duration.short} ${vars.motion.easing.standard}`,
  selectors: {
    "&:hover": { backgroundColor: vars.color.surfaceHover },
    "&:focus-within": {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: vars.focus.offset,
    },
  },
  "@media": {
    "(prefers-reduced-motion: reduce)": { transition: "none" },
  },
});

export const icon = style({
  flexShrink: 0,
  width: vars.size.icon.s,
  height: vars.size.icon.s,
  color: vars.color.onSurfaceMuted,
});

export const input = style({
  flex: 1,
  minWidth: 0,
  margin: 0,
  paddingBlock: vars.space.stack.tight,
  border: "none",
  backgroundColor: "transparent",
  color: "inherit",
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.body,
  fontWeight: vars.font.weight.body,
  lineHeight: vars.font.lineHeight.body,
  outline: "none",
  selectors: {
    "&::placeholder": { color: vars.color.onSurfaceMuted },
    // The field draws its own icon; the browser's clear button would double Escape.
    "&::-webkit-search-cancel-button": { display: "none" },
  },
});
