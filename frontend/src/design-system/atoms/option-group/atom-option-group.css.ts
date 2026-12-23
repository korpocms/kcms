import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const group = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
});

export const header = style({
  display: "flex",
  alignItems: "baseline",
  gap: vars.space.stack.regular,
  paddingInline: vars.space.element.compact,
  paddingBlockEnd: vars.space.stack.tight,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.eyebrow,
  lineHeight: vars.font.lineHeight.eyebrow,
  textTransform: "uppercase",
});

export const title = style({
  fontWeight: vars.font.weight.eyebrow,
  color: vars.color.onSurfaceMuted,
});

export const count = style({
  fontWeight: vars.font.weight.body,
  color: vars.color.onSurfaceMuted,
  fontVariantNumeric: "tabular-nums",
});
