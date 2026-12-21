import { globalStyle, style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const section = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.element.regular,
  paddingBlock: vars.space.element.relaxed,
  borderBlockEnd: `${vars.border.width.regular} solid ${vars.color.outline}`,
});

export const header = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  flexWrap: "wrap",
  gap: vars.space.element.regular,
});

export const rowList = style({
  display: "grid",
  gap: vars.space.stack.regular,
  margin: 0,
});

globalStyle(`${rowList} dd`, { margin: 0 });

export const term = style({
  display: "block",
});

export const linkList = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
  margin: 0,
  padding: 0,
  listStyle: "none",
});
