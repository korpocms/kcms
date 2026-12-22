import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// A card: a header row with the title and its action, then the values.
export const section = style({
  display: "flex",
  flexDirection: "column",
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.m,
  boxShadow: vars.shadow.s,
  backgroundColor: vars.color.surfaceRaised,
});

export const header = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  flexWrap: "wrap",
  gap: vars.space.element.compact,
  minHeight: vars.size.interaction.regular,
  paddingBlock: vars.space.element.compact,
  paddingInlineStart: vars.space.element.relaxed,
  paddingInlineEnd: vars.space.element.compact,
  selectors: {
    "&:not(:last-child)": {
      borderBlockEnd: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
    },
  },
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
  paddingInline: vars.space.element.relaxed,
  selectors: {
    "&:not(:last-child)": {
      borderBlockEnd: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
    },
  },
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

export const linkList = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
  margin: 0,
  paddingBlock: vars.space.element.regular,
  paddingInline: vars.space.element.relaxed,
  listStyle: "none",
  selectors: {
    [`${rowList} + &`]: {
      borderBlockStart: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
    },
  },
});

// Further content, such as a grid of people, below the values.
export const content = style({
  paddingBlock: vars.space.element.regular,
  paddingInline: vars.space.element.relaxed,
});
