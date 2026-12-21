import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

const reset = {
  margin: 0,
  padding: 0,
  listStyle: "none",
} as const;

// Entries that can be chosen are dense rows that light up under the
// pointer, as the list of a master-detail page.
export const selectableList = style({
  ...reset,
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
});

// Entries that only show values sit in a frame, divided by thin lines.
export const staticList = style({
  ...reset,
  display: "flex",
  flexDirection: "column",
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.m,
  backgroundColor: vars.color.surface,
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
      paddingInlineStart: vars.space.element.regular,
      paddingInlineEnd: vars.space.stack.regular,
      borderRadius: 0,
    },
    [`${staticList} > &:not(:last-child)`]: {
      borderBlockEnd: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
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

// Badges of a selectable entry sit beside its option, level with the
// option's first line, at their own width.
export const optionBadges = style({
  display: "flex",
  flexShrink: 0,
  alignSelf: "flex-start",
  gap: vars.space.element.compact,
  paddingBlockStart: `calc(${vars.space.stack.regular} + ${vars.border.width.regular})`,
});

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
