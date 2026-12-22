import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// As wide as its content, at most as wide as its container.
export const chip = style({
  display: "inline-flex",
  alignItems: "center",
  gap: vars.space.stack.regular,
  maxWidth: "100%",
  minWidth: 0,
  paddingInlineStart: vars.space.element.regular,
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.m,
  backgroundColor: vars.color.surface,
});

export const name = style({
  minWidth: 0,
  overflow: "hidden",
  whiteSpace: "nowrap",
  textOverflow: "ellipsis",
});

export const size = style({
  flexShrink: 0,
  whiteSpace: "nowrap",
});
