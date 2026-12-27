import { globalStyle, style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const section = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
});

export const options = style({
  display: "flex",
  flexDirection: "column",
});

// Parts the fields from the direction, as in a menu.
export const separator = style({
  height: vars.border.width.regular,
  marginBlock: vars.space.stack.tight,
  backgroundColor: vars.color.outlineSubtle,
});

// As on iOS: back at the start, the title in the middle, an action at
// the end, the title centred whatever the sides hold.
export const navBar = style({
  display: "grid",
  gridTemplateColumns: "1fr auto 1fr",
  alignItems: "center",
  gap: vars.space.element.compact,
});

globalStyle(`${navBar} > :last-child:not(:nth-child(2))`, {
  justifySelf: "end",
});
