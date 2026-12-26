import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const field = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
});

// The chosen value stands out as a tinted card, so it reads as settled.
export const card = style({
  display: "flex",
  alignItems: "center",
  gap: vars.space.element.regular,
  paddingBlock: vars.space.element.regular,
  paddingInline: vars.space.element.relaxed,
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.l,
  backgroundColor: vars.color.selected,
});

export const sign = style({
  display: "flex",
  flex: "none",
  alignItems: "center",
  justifyContent: "center",
  width: vars.size.interaction.regular,
  height: vars.size.interaction.regular,
  borderRadius: vars.radius.m,
  backgroundColor: vars.color.surface,
});

export const words = style({
  flex: 1,
  minWidth: 0,
  display: "flex",
  flexDirection: "column",
});
