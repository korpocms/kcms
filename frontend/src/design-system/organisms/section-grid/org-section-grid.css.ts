import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import { sectionHeader } from "../section/org-section.css.ts";

// As many columns as fit at one and a half sidebars each, one on a
// phone; every row as tall as the tallest card, so all cards match.
export const grid = style({
  display: "grid",
  gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, calc(${vars.size.content.sidebar} * 1.5)), 1fr))`,
  gridAutoRows: "1fr",
  gap: vars.space.stack.regular,
});

// A card like a dashboard panel, around a flat section.
export const card = style({
  display: "flex",
  flexDirection: "column",
  minWidth: 0,
  padding: vars.space.element.relaxed,
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.card,
  boxShadow: vars.shadow.s,
  backgroundColor: vars.color.surfaceRaised,
});

export const header = sectionHeader;

// As tall as a button, so titles with and without one line up.
export const headerEnd = style({
  display: "flex",
  minHeight: vars.size.interaction.regular,
  alignItems: "center",
  gap: vars.space.element.compact,
});

export const content = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.element.regular,
  paddingBlockStart: vars.space.element.regular,
});
