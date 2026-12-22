import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const list = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.regular,
  margin: 0,
});

// Term and value stand side by side, one quarter to three quarters, once
// the list is wider than a narrow column, and stacked below that, like
// the rows of a data section. The basis is negative, and so taken as 0,
// above that width, and larger than the row below it, so each part takes
// a line of its own.
const basis = `calc((${vars.size.content.narrow} - 100%) * 999)`;

export const row = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "baseline",
  columnGap: vars.space.element.relaxed,
  rowGap: vars.space.stack.tight,
});

export const term = style({
  flex: `1 1 ${basis}`,
});

// Several parts of one value, such as a code block and its copy button,
// stack at the start.
export const value = style({
  display: "flex",
  flexDirection: "column",
  alignItems: "flex-start",
  gap: vars.space.stack.regular,
  flex: `3 1 ${basis}`,
  minWidth: 0,
  margin: 0,
  overflowWrap: "anywhere",
});
