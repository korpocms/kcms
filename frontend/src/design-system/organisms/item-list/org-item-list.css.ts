import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const list = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
  margin: 0,
  padding: 0,
  listStyle: "none",
});

export const item = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: vars.space.element.regular,
});

export const entry = style({
  display: "flex",
  flexDirection: "column",
});

export const dropTarget = style({
  outline: `${vars.border.width.strong} solid ${vars.color.primary}`,
  borderRadius: vars.radius.m,
});
