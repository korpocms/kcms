import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const section = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.regular,
  padding: vars.space.element.relaxed,
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.m,
  boxShadow: vars.shadow.s,
  backgroundColor: vars.color.surfaceRaised,
});

export const header = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  flexWrap: "wrap",
  gap: vars.space.element.compact,
});
