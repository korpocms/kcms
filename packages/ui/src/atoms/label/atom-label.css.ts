import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const label = style({
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.label,
  fontWeight: vars.font.weight.label,
  lineHeight: vars.font.lineHeight.label,
  color: vars.color.onSurface,
});
