import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// A card with a danger edge: the title, then one row per action.
export const section = style({
  display: "flex",
  flexDirection: "column",
  border: `${vars.border.width.regular} solid ${vars.color.danger}`,
  borderRadius: vars.radius.m,
  backgroundColor: vars.color.surfaceRaised,
});

export const header = style({
  paddingBlock: vars.space.element.regular,
  paddingInline: vars.space.element.relaxed,
  borderBlockEnd: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
});

export const rowList = style({
  display: "flex",
  flexDirection: "column",
  margin: 0,
  padding: 0,
  listStyle: "none",
});

// Text and button stand side by side once the card is wider than a
// narrow column, and stacked below that: the basis is negative, and so
// taken as 0, above that width, and larger than the row below it.
export const row = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "space-between",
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

export const text = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
  flex: `1 1 calc((${vars.size.content.narrow} - 100%) * 999)`,
  minWidth: 0,
});
