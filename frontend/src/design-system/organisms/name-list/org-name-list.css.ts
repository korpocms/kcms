import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// Flat like a data section: a heading row, then the names.
export const section = style({
  display: "flex",
  flexDirection: "column",
});

// The title, with its description below it, and the action at the end of
// the row, which wraps below the title once both no longer fit.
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

// The action wraps below the title only once the title would be
// narrower than a narrow column, as in a page header.
export const heading = style({
  display: "flex",
  flexDirection: "column",
  flex: `1 1 ${vars.size.content.narrow}`,
  gap: vars.space.stack.tight,
  minWidth: 0,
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
  paddingBlock: vars.space.stack.regular,
  borderBlockEnd: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
});

export const empty = style({
  paddingBlock: vars.space.element.regular,
});

// A line in place of a name, as wide as a typical one.
export const placeholder = style({
  display: "block",
  gridColumn: "1 / -1",
  width: "40%",
});
