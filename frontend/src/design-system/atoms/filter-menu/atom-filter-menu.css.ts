import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const header = style({
  paddingInline: vars.space.element.compact,
  paddingBlock: vars.space.stack.tight,
  color: vars.color.onSurfaceMuted,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.label,
  fontWeight: vars.font.weight.label,
  lineHeight: vars.font.lineHeight.label,
});

// Keeps the labels of chosen and other options in one column.
export const mark = style({
  display: "block",
  flexShrink: 0,
  width: vars.size.icon.s,
  height: vars.size.icon.s,
  marginInlineEnd: vars.space.stack.regular,
});

// A filter that hides entries is easy to forget; the trigger stays tinted.
export const active = style({
  color: vars.color.primary,
});
