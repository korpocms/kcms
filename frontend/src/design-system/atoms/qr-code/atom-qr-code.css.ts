import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// It shrinks in a narrow place and stays square; a column that is too
// short, such as the body of a dialog, scrolls instead of squeezing it.
export const code = style({
  display: "block",
  width: vars.size.qrCode,
  maxWidth: "100%",
  height: "auto",
  flexShrink: 0,
  borderRadius: vars.radius.s,
  backgroundColor: vars.color.qrBackground,
  fill: vars.color.qrModule,
});
