import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// A card with a title row, like a data section, then the names.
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
  minHeight: vars.size.interaction.regular,
  paddingBlock: vars.space.element.compact,
  paddingInline: vars.space.element.relaxed,
  borderBlockEnd: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
});

// A grid, so every detail starts in one column after the longest name.
export const list = style({
  display: "grid",
  gridTemplateColumns: "max-content 1fr",
  columnGap: vars.space.element.relaxed,
  margin: 0,
  padding: 0,
  listStyle: "none",
});

// Each item spans both columns and lines its parts up with the list's
// columns, keeping the list semantics that display: contents would lose.
export const entry = style({
  display: "grid",
  gridColumn: "1 / -1",
  gridTemplateColumns: "subgrid",
  alignItems: "baseline",
  paddingBlock: vars.space.element.compact,
  paddingInline: vars.space.element.relaxed,
  selectors: {
    "&:not(:last-child)": {
      borderBlockEnd: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
    },
  },
});

export const empty = style({
  paddingBlock: vars.space.element.regular,
  paddingInline: vars.space.element.relaxed,
});
