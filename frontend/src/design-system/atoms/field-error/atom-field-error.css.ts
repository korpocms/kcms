import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const error = style({
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.bodySmall,
  fontWeight: vars.font.weight.label,
  lineHeight: vars.font.lineHeight.bodySmall,
  color: vars.color.danger,
});
