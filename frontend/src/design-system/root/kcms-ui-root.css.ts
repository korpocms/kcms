import { style } from "@vanilla-extract/css";
import { vars } from "../tokens/contract.css.ts";

export const root = style({
  fontFamily: vars.font.family.text,
  backgroundColor: vars.color.background,
  color: vars.color.onSurface,
});
