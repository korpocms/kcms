import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const section = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.element.regular,
  paddingBlock: vars.space.element.relaxed,
  borderBlockEnd: `${vars.border.width.regular} solid ${vars.color.outline}`,
});

// A grid, so every detail starts in one column after the longest name.
export const list = style({
  display: "grid",
  gridTemplateColumns: "max-content 1fr",
  columnGap: vars.space.element.regular,
  rowGap: vars.space.stack.tight,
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
});
