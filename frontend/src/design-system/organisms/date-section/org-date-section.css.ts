import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import { sectionFrame, sectionHeader } from "../section/org-section.css.ts";

// Flat like a data section: a heading row, then the entries, divided by
// hairlines.
export const section = sectionFrame;

export const header = sectionHeader;

export const list = style({
  display: "flex",
  flexDirection: "column",
  margin: 0,
  padding: 0,
  listStyle: "none",
});

// The title's link stretches over the whole entry. Under the pointer the
// entry lights up a little beyond its text on both sides, while the text
// and the hairline keep to the edges of the section.
export const entry = style({
  position: "relative",
  display: "flex",
  alignItems: "baseline",
  gap: vars.space.element.relaxed,
  paddingBlock: vars.space.element.regular,
  borderBlockEnd: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  selectors: {
    "&:hover": {
      backgroundColor: vars.color.surfaceHover,
      boxShadow: `calc(${vars.space.stack.regular} * -1) 0 0 ${vars.color.surfaceHover}, ${vars.space.stack.regular} 0 0 ${vars.color.surfaceHover}`,
    },
  },
});

// Digits of one width keep the dates equally wide, so the titles line up.
export const date = style({
  flexShrink: 0,
  fontVariantNumeric: "tabular-nums",
});

// Title and note share a line once the section is wider than a narrow
// column; below that the title takes the whole line and the note follows
// under it. The basis works as in a data section.
export const body = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "baseline",
  flex: 1,
  columnGap: vars.space.element.relaxed,
  rowGap: vars.space.stack.tight,
  minWidth: 0,
});

export const title = style({
  flex: `1 1 calc((${vars.size.content.narrow} - 100%) * 999)`,
  minWidth: 0,
  overflowWrap: "anywhere",
});

export const end = style({
  display: "flex",
  alignItems: "center",
  gap: vars.space.element.compact,
});

export const empty = style({
  paddingBlock: vars.space.element.regular,
});

// A line in place of an entry, as wide as a typical one.
export const placeholder = style({
  display: "block",
  width: "40%",
});
