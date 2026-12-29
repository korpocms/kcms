import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// The picture and its button share a line and wrap on narrow screens.
export const row = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: vars.space.element.relaxed,
});

// A frame keeps the edge of a transparent picture visible.
export const frame = style({
  boxSizing: "border-box",
  flexShrink: 0,
  inlineSize: vars.size.avatar,
  blockSize: vars.size.avatar,
  padding: vars.space.element.compact,
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.m,
  backgroundColor: vars.color.surface,
});
