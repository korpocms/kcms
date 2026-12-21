import { style } from "@vanilla-extract/css";
import { vars } from "../tokens/contract.css.ts";

export const root = style({
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.body,
  lineHeight: vars.font.lineHeight.body,
  backgroundColor: vars.color.background,
  color: vars.color.onSurface,
  // Grayscale smoothing keeps light text on dark surfaces from looking
  // bold on macOS.
  WebkitFontSmoothing: "antialiased",
  MozOsxFontSmoothing: "grayscale",
});
