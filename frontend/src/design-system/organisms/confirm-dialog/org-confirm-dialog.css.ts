import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// Labels in a narrow first column, values beside them.
export const factList = style({
  display: "grid",
  gridTemplateColumns: "auto 1fr",
  columnGap: vars.space.element.relaxed,
  rowGap: vars.space.stack.regular,
  margin: 0,
});

// The rows take part in the list's grid.
export const fact = style({
  display: "contents",
});

export const cell = style({
  margin: 0,
  minWidth: 0,
  overflowWrap: "anywhere",
});
