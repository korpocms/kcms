import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// The icon sits before the label on the same line, such as in a table
// cell that keeps its content on one line.
export const iconLabel = style({
  display: "inline-flex",
  alignItems: "center",
  gap: vars.space.element.regular,
  minWidth: 0,
  verticalAlign: "middle",
});
