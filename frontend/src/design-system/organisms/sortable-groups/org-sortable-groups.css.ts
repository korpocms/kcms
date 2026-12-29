import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const list = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.element.relaxed,
  margin: 0,
  padding: 0,
  listStyle: "none",
});

// A framed group, so several groups of the same fields stay apart. It
// takes the focus only from code, after another one was removed.
export const group = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.element.relaxed,
  padding: vars.space.element.relaxed,
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.m,
  backgroundColor: vars.color.surfaceRaised,
});

export const header = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "space-between",
  gap: vars.space.element.compact,
});

export const actions = style({
  display: "flex",
  alignItems: "center",
  gap: vars.space.element.compact,
});
