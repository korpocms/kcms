import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const field = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.regular,
});

export const labelText = style({
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.label,
  fontWeight: vars.font.weight.label,
  lineHeight: vars.font.lineHeight.label,
  color: vars.color.onSurface,
});

// Holds the select and its chevron, which sits over the select's end.
export const control = style({
  position: "relative",
  display: "flex",
  alignItems: "center",
});

// The native arrow is replaced by the chevron, so the select looks the
// same as an input in every browser; the list of options stays native.
export const select = style({
  appearance: "none",
  width: "100%",
  minHeight: vars.size.interaction.regular,
  margin: 0,
  paddingBlock: vars.space.stack.tight,
  paddingInlineStart: vars.space.element.regular,
  paddingInlineEnd: `calc(${vars.space.element.regular} + ${vars.size.icon.s} + ${vars.space.stack.regular})`,
  border: `${vars.border.width.regular} solid ${vars.color.outline}`,
  borderRadius: vars.radius.m,
  boxShadow: vars.shadow.s,
  backgroundColor: vars.color.surface,
  color: vars.color.onSurface,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.body,
  fontWeight: vars.font.weight.body,
  lineHeight: vars.font.lineHeight.body,
  cursor: "pointer",
  outline: "none",
  transition: `border-color ${vars.motion.duration.short} ${vars.motion.easing.standard}`,
  selectors: {
    "&:hover": { borderColor: vars.color.onSurfaceMuted },
    "&:focus-visible": {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: vars.focus.offset,
    },
  },
  "@media": {
    "(prefers-reduced-motion: reduce)": { transition: "none" },
  },
});

export const chevron = style({
  position: "absolute",
  insetInlineEnd: vars.space.element.regular,
  width: vars.size.icon.s,
  height: vars.size.icon.s,
  color: vars.color.onSurfaceMuted,
  pointerEvents: "none",
});
