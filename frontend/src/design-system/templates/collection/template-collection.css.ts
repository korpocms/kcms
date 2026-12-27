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

// The search shrinks to leave room for a filter beside it on a phone and
// stops growing at a readable width on a wide screen.
export const search = style({
  flex: `1 1 calc(${vars.size.content.sidebar} / 2)`,
  maxWidth: vars.size.content.narrow,
  minWidth: 0,
});

// The parts of the content, such as a notice, a grid, and the uploads
// below it, keep their distance from each other. It clips nothing: a wide
// table scrolls within its own box, and tables and lists reach out into
// the page's padding so their text lines up with the headings.
export const content = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.regular,
  minWidth: 0,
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

// Controls beside a search line up with its input, not with the label
// above it or a hint below it.
export const besideSearch = style({
  display: "flex",
  flexWrap: "wrap",
  gap: vars.space.stack.regular,
  alignSelf: "flex-start",
  // The label's line is its font size times its unitless line height.
  marginBlockStart: `calc(${vars.font.size.label} * ${vars.font.lineHeight.label} + ${vars.space.stack.regular})`,
});

// With an action bar the page fills the screen below what the frame
// keeps at the top, less the frame's padding and edge, so the bar sits at
// the bottom of the screen also below a short list.
export const pageWithActionBar = style({
  minBlockSize: `calc(${vars.size.page.minHeight} - ${stickyTop} - 2 * ${vars.space.screen.regular} - ${vars.border.width.regular})`,
});

// Keeps the action bar at the bottom of the screen, also while the
// content scrolls beneath it, so actions on records chosen far down the
// page stay in reach.
export const actionBar = style({
  position: "sticky",
  insetBlockEnd: vars.space.screen.regular,
  zIndex: 1,
  alignSelf: "center",
  maxWidth: "100%",
  marginBlockStart: "auto",
});
