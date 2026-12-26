import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const field = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.regular,
  minWidth: 0,
});

export const hint = style({
  display: "flex",
  alignItems: "center",
  gap: vars.space.stack.regular,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.bodySmall,
  lineHeight: vars.font.lineHeight.bodySmall,
});

// The icon keeps to the first line while the text wraps beside it.
export const problemRow = style({
  display: "flex",
  alignItems: "flex-start",
  gap: vars.space.stack.regular,
});
