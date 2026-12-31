import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import { sectionHeader, sectionFrame } from "../section/org-section.css.ts";

// Flat like the data section: a heading row with the title and its
// action, then one block per entry, divided by hairlines.
export const section = sectionFrame;

export const header = sectionHeader;

export const empty = style({
  paddingBlock: vars.space.element.regular,
});

export const entryList = style({
  display: "flex",
  flexDirection: "column",
  margin: 0,
  padding: 0,
  listStyle: "none",
});

export const entry = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.element.regular,
  paddingBlock: vars.space.element.relaxed,
  borderBlockEnd: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
});

export const entryHeader = style({
  display: "flex",
  alignItems: "center",
  gap: vars.space.element.regular,
});

export const summary = style({
  display: "flex",
  flexDirection: "column",
  flex: 1,
  minWidth: 0,
});

// The badge follows the name and wraps below it where there is no room.
export const nameRow = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  columnGap: vars.space.element.compact,
  rowGap: vars.space.stack.tight,
});

// A link takes the font around it, so it looks as strong as a name
// without a link.
export const name = style({
  minWidth: 0,
  fontSize: vars.font.size.label,
  fontWeight: vars.font.weight.label,
  lineHeight: vars.font.lineHeight.label,
  overflowWrap: "anywhere",
});

// Above 0 once the section is wider than a narrow column, and then larger
// than any size below; negative in a narrower one, such as on a phone.
const beyondNarrow = `calc((100% - ${vars.size.content.narrow}) * 999)`;

// The steps stand below the name, beside the mark. In a narrow section
// the padding would be negative, and so is 0: they start at its edge.
export const stepList = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.regular,
  margin: 0,
  paddingInlineStart: `min(${beyondNarrow}, calc(${vars.size.icon.m} + ${vars.space.element.regular}))`,
});

// The dates of all entries take the same width, so the titles line up; a
// narrow section keeps only the room a date such as "WS 2014/15" needs.
export const step = style({
  display: "grid",
  gridTemplateColumns: `clamp(calc(${vars.size.interaction.regular} * 2.6), ${beyondNarrow}, calc(${vars.size.interaction.regular} * 3.5)) minmax(0, 1fr)`,
  columnGap: vars.space.element.regular,
});

export const stepText = style({
  display: "flex",
  flexDirection: "column",
  minWidth: 0,
  margin: 0,
  overflowWrap: "anywhere",
});
