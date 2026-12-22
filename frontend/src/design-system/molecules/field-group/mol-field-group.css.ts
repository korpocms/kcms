import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// A framed group, so several groups of the same fields stay apart.
export const group = style({
  minWidth: 0,
  margin: 0,
  padding: vars.space.element.relaxed,
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.m,
});

// Floated, the legend stays inside the frame, in one row with the remove
// button.
export const legend = style({
  float: "left",
  display: "flex",
  alignItems: "center",
  minHeight: vars.size.interaction.regular,
  padding: 0,
});

export const actions = style({
  display: "flex",
  justifyContent: "flex-end",
  minHeight: vars.size.interaction.regular,
});

export const fields = style({
  clear: "both",
  display: "flex",
  flexDirection: "column",
  gap: vars.space.element.relaxed,
  paddingBlockStart: vars.space.element.compact,
});
