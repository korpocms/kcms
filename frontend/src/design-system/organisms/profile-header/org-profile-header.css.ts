import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const frame = style({
  display: "flex",
  flexDirection: "column",
  alignItems: "flex-start",
  gap: vars.space.stack.regular,
});

export const share = style({
  alignSelf: "flex-start",
  marginInlineStart: "auto",
});

// Flat on the page card, as the sections below it are.
export const summary = style({
  alignSelf: "stretch",
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: vars.space.element.relaxed,
});

export const picture = style({
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: vars.space.stack.regular,
});

export const identity = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.regular,
  flex: "1 1 0%",
  minInlineSize: vars.size.menu.minWidth,
});

export const badges = style({
  display: "flex",
  flexWrap: "wrap",
  gap: vars.space.stack.regular,
});

// The photo takes the room the modal leaves between its header and footer.
export const large = style({
  display: "flex",
  blockSize: "100%",
  minBlockSize: 0,
});
