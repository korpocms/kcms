import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

const reset = {
  margin: 0,
  padding: 0,
  listStyle: "none",
} as const;

// Entries that can be chosen are dense rows that light up under the
// pointer. The list reaches out by their padding, as a table does, so
// their text lines up with the headings above it.
export const selectableList = style({
  ...reset,
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
  marginInline: `calc(${vars.space.element.regular} * -1)`,
});

// Entries that only show values are quiet under the pointer, so nothing
// lights up around their text: it starts at the edge of the content.
export const staticList = style({
  ...reset,
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
});

export const item = style({
  display: "flex",
  alignItems: "center",
  gap: vars.space.stack.tight,
  borderRadius: vars.radius.m,
  selectors: {
    [`${staticList} > &`]: {
      gap: vars.space.element.compact,
      minHeight: vars.size.interaction.regular,
      paddingBlock: vars.space.stack.regular,
    },
  },
});

export const entry = style({
  display: "flex",
  flexDirection: "column",
  flex: "1 1 0%",
  minWidth: 0,
});

export const firstLine = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: vars.space.element.compact,
});

// The entry a dragged entry would take the place of.
export const dropTarget = style({
  outline: `${vars.border.width.strong} solid ${vars.color.focusRing}`,
  outlineOffset: `calc(${vars.border.width.strong} * -1)`,
});

export const empty = style({
  paddingBlock: vars.space.stack.loose,
  paddingInline: vars.space.element.relaxed,
  border: `${vars.border.width.regular} dashed ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.m,
  textAlign: "center",
});

// A placeholder row has the size of a selectable entry: a label line and
// a shorter detail line.
export const placeholder = style({
  display: "flex",
  flexDirection: "column",
  paddingBlock: vars.space.stack.regular,
  paddingInline: vars.space.element.regular,
});

export const placeholderLabel = style({ display: "block", width: "60%" });

export const placeholderDetail = style({ display: "block", width: "35%" });

export const filtered = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
});

export const filterBar = style({
  display: "flex",
  justifyContent: "flex-end",
});
