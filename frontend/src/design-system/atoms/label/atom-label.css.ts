import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const label = style({
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.label,
  fontWeight: vars.font.weight.label,
  lineHeight: vars.font.lineHeight.label,
  color: vars.color.onSurface,
});

// Read by assistive technology, but takes no room on the screen.
export const hidden = style({
  position: "absolute",
  width: 1,
  height: 1,
  overflow: "hidden",
  clipPath: "inset(50%)",
  whiteSpace: "nowrap",
});
