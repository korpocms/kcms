import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// The name of the figure, the figure itself, what it is compared with,
// and its judgement, stacked in a box of the surface.
export const tile = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
  minWidth: 0,
  paddingBlock: vars.space.element.regular,
  paddingInline: vars.space.element.relaxed,
  borderRadius: vars.radius.m,
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  backgroundColor: vars.color.surface,
});

export const status = style({
  display: "flex",
  alignItems: "center",
  gap: vars.space.stack.regular,
});
