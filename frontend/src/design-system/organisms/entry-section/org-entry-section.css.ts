import { globalStyle, style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// Flat like the data section: a heading row with the title and its
// action, then one block per entry, divided by hairlines.
export const section = style({
  display: "flex",
  flexDirection: "column",
});

export const header = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  flexWrap: "wrap",
  gap: vars.space.element.compact,
  minHeight: vars.size.interaction.regular,
  paddingBlockEnd: vars.space.stack.tight,
  borderBlockEnd: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
});

export const entryList = style({
  display: "flex",
  flexDirection: "column",
  margin: 0,
  padding: 0,
  listStyle: "none",
});

export const entry = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
  paddingBlock: vars.space.element.regular,
  borderBlockEnd: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
});

export const empty = style({
  paddingBlock: vars.space.element.regular,
});

export const detailList = style({
  display: "flex",
  flexDirection: "column",
  margin: 0,
});

// Label and value side by side, one third to two thirds, once the card is
// wider than a narrow column, and stacked below that, as in the data
// section. Every row has the height of a link row, so the rows keep one
// rhythm.
const basis = `calc((${vars.size.content.narrow} - 100%) * 999)`;

export const detail = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  columnGap: vars.space.element.relaxed,
  minHeight: vars.size.interaction.regular,
});

export const term = style({
  flex: `1 1 ${basis}`,
});

export const value = style({
  flex: `2 1 ${basis}`,
  minWidth: 0,
  margin: 0,
  overflowWrap: "anywhere",
});

// A phone number or address is the whole target, so it gets the height of
// a button for fingers.
export const linkValue = style({});

globalStyle(`${linkValue} > a`, {
  display: "inline-flex",
  alignItems: "center",
  minHeight: vars.size.interaction.regular,
});
