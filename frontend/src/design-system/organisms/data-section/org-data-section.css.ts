import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import { sectionHeader, sectionFrame } from "../section/org-section.css.ts";

// Below the heading row, the values are divided by hairlines.
export const section = sectionFrame;

export const header = sectionHeader;

export const description = style({
  paddingBlockStart: vars.space.element.regular,
});

export const rowList = style({
  display: "flex",
  flexDirection: "column",
  margin: 0,
});

// Label and value stand side by side, one third to two thirds, once the
// card is wider than a narrow column, and stacked below that. The basis
// is negative, and so taken as 0, above that width, and larger than the
// row below it, so each part takes a line of its own.
const basis = `calc((${vars.size.content.narrow} - 100%) * 999)`;

export const row = style({
  display: "flex",
  flexWrap: "wrap",
  columnGap: vars.space.element.relaxed,
  rowGap: vars.space.stack.tight,
  paddingBlock: vars.space.element.regular,
  borderBlockEnd: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
});

// The mark is higher than a line of text: the label stands level with the
// name beside it. Stacked, the gap makes up for the mark reaching up, so it
// keeps the usual distance below the label.
export const recordRow = style([
  row,
  {
    alignItems: "center",
    rowGap: `calc(2 * ${vars.space.stack.tight})`,
  },
]);

export const term = style({
  flex: `1 1 ${basis}`,
});

export const value = style({
  flex: `2 1 ${basis}`,
  minWidth: 0,
  margin: 0,
  overflowWrap: "anywhere",
});

// Several links of one value stack below each other.
export const valueLinks = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
  margin: 0,
  padding: 0,
  listStyle: "none",
});

// A record's mark stands before its name. The mark reaches into the
// padding of the row, which so grows only a little.
export const marked = style({
  display: "flex",
  alignItems: "center",
  gap: vars.space.element.compact,
  marginBlock: `calc(${vars.space.stack.tight} * -1)`,
});

// As high as a band and as wide as a glyph, which is a little wider than
// a band, also while there is no mark yet.
export const mark = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0,
  inlineSize: vars.size.icon.m,
  blockSize: vars.size.interaction.regular,
});

export const linkList = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
  margin: 0,
  padding: 0,
  paddingBlock: vars.space.element.regular,
  listStyle: "none",
});

// Further content, such as a grid of people, below the values.
export const content = style({
  paddingBlock: vars.space.element.regular,
});
