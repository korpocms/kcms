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

export const card = style({
  alignSelf: "stretch",
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: vars.space.element.relaxed,
  padding: vars.space.element.relaxed,
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.l,
  boxShadow: vars.shadow.s,
  backgroundColor: vars.color.surfaceRaised,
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

export const actions = style({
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
