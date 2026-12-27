import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import { besideTheSidebar } from "../../tokens/media.ts";
import { sectionHeader } from "../section/org-section.css.ts";

// Wrapping flex rows, not grid columns, so the cards of a short last row
// grow over its whole width instead of leaving empty cells. A row is as
// tall as its tallest card; one card alone in a row keeps its height.
// Beside the sidebar the page card has the window's height, and the
// rows share what the header leaves of it.
export const grid = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "stretch",
  gap: vars.space.stack.regular,
  "@media": {
    [besideTheSidebar]: {
      flexGrow: 1,
      alignContent: "stretch",
    },
  },
});

// A card like a dashboard panel, around a flat section, at least one and
// a half sidebars wide, so its entries keep their lines.
export const card = style({
  display: "flex",
  flexDirection: "column",
  flex: `1 1 calc(${vars.size.content.sidebar} * 1.5)`,
  minWidth: `min(100%, calc(${vars.size.content.sidebar} * 1.5))`,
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
