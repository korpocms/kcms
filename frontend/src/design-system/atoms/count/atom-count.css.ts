import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const badge = style({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  minWidth: vars.size.icon.m,
  height: vars.size.icon.m,
  paddingInline: vars.space.element.compact,
  borderRadius: vars.radius.full,
  backgroundColor: vars.color.primary,
  color: vars.color.onPrimary,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.label,
  fontWeight: vars.font.weight.label,
  lineHeight: vars.font.lineHeight.label,
  fontVariantNumeric: "tabular-nums",
});
