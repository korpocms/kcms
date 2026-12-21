import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const hint = style({
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.bodySmall,
  fontWeight: vars.font.weight.bodySmall,
  lineHeight: vars.font.lineHeight.bodySmall,
  color: vars.color.onSurfaceMuted,
});
