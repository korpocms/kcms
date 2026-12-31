import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// Without a frame, so the rows keep the width of the fields around them.
export const group = style({
  minWidth: 0,
  margin: 0,
  padding: 0,
  border: "none",
});

export const legend = style({ padding: 0 });

export const list = style({
  display: "flex",
  flexDirection: "column",
  margin: 0,
  padding: 0,
  listStyle: "none",
});

// A row takes the focus only from the removed one before it, so it shows
// no ring: the next Tab reaches its first field.
export const item = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.element.compact,
  paddingBlock: vars.space.element.relaxed,
  borderBlockEnd: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  outline: "none",
});

// The label of the quiet button starts where the inputs above it do.
export const reveal = style({
  display: "flex",
  marginInlineStart: `calc(-1 * (${vars.space.element.relaxed} + ${vars.border.width.regular}))`,
});

export const add = style({
  display: "flex",
  paddingBlockStart: vars.space.element.relaxed,
});
