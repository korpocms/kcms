import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// Spans its container, also in a toolbar that lays its parts in a row.
export const header = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.regular,
  inlineSize: "100%",
});

// The actions wrap below the heading once both no longer fit side by
// side, such as on a phone.
export const row = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "space-between",
  gap: vars.space.stack.loose,
});

export const heading = style({
  display: "flex",
  flexDirection: "column",
  flex: `1 1 ${vars.size.content.narrow}`,
  gap: vars.space.stack.tight,
  minWidth: 0,
});

// Aligned at the bottom, so a labelled control such as a select lines up
// with the buttons beside it.
export const actions = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "flex-end",
  gap: vars.space.stack.regular,
});

// Controls such as a view switch stay beside the title as long as the
// title keeps a column as wide as the sidebar, so they keep their place
// at the top of the page; a long description wraps instead of pushing
// them below.
export const headingBesideControls = style({
  flexBasis: 0,
  minInlineSize: `min(100%, ${vars.size.content.sidebar})`,
});

// The back button sits above the title, at the start of the column.
export const back = style({
  display: "flex",
});

// Badges follow the title and wrap below it once the row is full.
export const titleLine = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: vars.space.element.compact,
});

// The leading visual sits before title and description, centred on them.
export const titleBlock = style({
  display: "flex",
  alignItems: "center",
  gap: vars.space.element.regular,
  minWidth: 0,
});

export const titleTexts = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
  minWidth: 0,
});

// The count reads as part of the title line, on its baseline.
export const titleAndCount = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "baseline",
  gap: vars.space.element.compact,
  minWidth: 0,
});
