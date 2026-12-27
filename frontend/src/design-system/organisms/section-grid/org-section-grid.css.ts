import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// As many columns as fit at one and a half sidebars each, one on a
// phone; the cards of a row are as tall as the tallest.
export const grid = style({
  display: "grid",
  gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, calc(${vars.size.content.sidebar} * 1.5)), 1fr))`,
  gap: vars.space.stack.regular,
  alignItems: "start",
});

// A card like a dashboard panel, around a flat section.
export const card = style({
  minWidth: 0,
  padding: vars.space.element.relaxed,
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.card,
  boxShadow: vars.shadow.s,
  backgroundColor: vars.color.surfaceRaised,
});
