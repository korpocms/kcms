import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const page = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  minHeight: vars.size.page.minHeight,
  padding: vars.space.screen.compact,
  backgroundColor: vars.color.background,
});

// One task on its own sits on a card, set off from the page by a thin edge
// and a soft shadow.
export const card = style({
  width: "100%",
  maxWidth: vars.size.content.narrow,
  padding: vars.space.screen.regular,
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.l,
  boxShadow: vars.shadow.s,
  backgroundColor: vars.color.surfaceRaised,
});
