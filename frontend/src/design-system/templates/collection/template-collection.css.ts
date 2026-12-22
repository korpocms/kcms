import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import { stickyTop } from "../../tokens/sticky-top.css.ts";

// The header stands apart from the list; toolbar, table, and pages below
// it read as one block. The page stops growing at a width where a table
// still reads as one line per record.
export const page = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.screen.regular,
  maxWidth: vars.size.content.wide,
});

export const list = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.loose,
  minWidth: 0,
});

// Search and filters sit in one row and wrap onto the next on narrow
// screens. They align at their bottom edge, so a button lines up with
// the boxes of fields that carry a label above them.
export const toolbar = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "flex-end",
  gap: vars.space.stack.regular,
});

// A wide table scrolls within its own box, so the page never scrolls
// sideways.
export const content = style({
  minWidth: 0,
  overflowX: "auto",
});

// Keeps the controls of an endless list in reach; the background hides
// what scrolls beneath it.
export const stickyToolbar = style({
  position: "sticky",
  insetBlockStart: stickyTop,
  zIndex: 1,
  paddingBlock: vars.space.stack.regular,
  backgroundColor: vars.color.background,
});
