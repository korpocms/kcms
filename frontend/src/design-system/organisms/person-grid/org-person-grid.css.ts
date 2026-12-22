import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const grid = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.loose,
});

export const filterBar = style({
  display: "flex",
  justifyContent: "flex-end",
});

export const group = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.regular,
});

// As many columns as fit cards of at least the menu width.
export const cards = style({
  display: "grid",
  gridTemplateColumns: `repeat(auto-fill, minmax(${vars.size.menu.minWidth}, 1fr))`,
  gap: vars.space.stack.regular,
  margin: 0,
  padding: 0,
  listStyle: "none",
});

export const card = style({
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: vars.space.stack.tight,
  padding: vars.space.element.regular,
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.m,
  backgroundColor: vars.color.surface,
  textAlign: "center",
});

// Rows hold the name and detail side by side with the picture, so they
// need wider columns than cards.
export const rows = style([
  cards,
  {
    gridTemplateColumns: `repeat(auto-fill, minmax(${vars.size.content.sidebar}, 1fr))`,
  },
]);

export const row = style({
  display: "flex",
  alignItems: "center",
  gap: vars.space.element.regular,
  padding: vars.space.element.regular,
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.m,
  backgroundColor: vars.color.surface,
});

export const rowText = style({
  display: "flex",
  flexDirection: "column",
  alignItems: "flex-start",
  minWidth: 0,
});
