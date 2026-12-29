import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import { touchFieldText } from "../../tokens/field-text.ts";

export const group = style({
  display: "flex",
  alignItems: "center",
  gap: vars.space.stack.tight,
  width: "100%",
  minHeight: vars.size.interaction.regular,
  paddingInline: vars.space.element.regular,
  // Lightly filled to read as part of the page, with the edge every
  // field has, so its boundary keeps the 3:1 contrast of WCAG 1.4.11.
  border: `${vars.border.width.regular} solid ${vars.color.outline}`,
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
  "@media": touchFieldText,
});
