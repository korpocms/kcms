import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const brand = style({
  display: "flex",
  alignItems: "center",
  gap: vars.space.element.compact,
  minInlineSize: 0,
});

export const mark = style({
  display: "flex",
  flex: "none",
  alignItems: "center",
  justifyContent: "center",
  inlineSize: vars.size.brandMark,
  blockSize: vars.size.brandMark,
  borderRadius: vars.radius.m,
  backgroundColor: vars.color.primary,
  color: vars.color.onPrimary,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.label,
  fontWeight: vars.font.weight.heading,
  lineHeight: vars.font.lineHeight.heading,
});

// Lets the name shrink below its content width to end in an ellipsis.
export const names = style({
  display: "flex",
  flexDirection: "column",
  minInlineSize: 0,
});
