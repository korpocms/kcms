import { globalStyle, style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const root = style({
  position: "relative",
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.regular,
});

// The width from which tags fit inside the search field; the component
// compares its own width with it.
export const probe = style({
  position: "absolute",
  width: vars.size.content.narrow,
  height: 0,
  visibility: "hidden",
  pointerEvents: "none",
});

// Narrower, the tags take a row of their own below the search or the
// result, so they are never cut short.
export const tagRow = style({
  display: "flex",
  flexWrap: "wrap",
  gap: vars.space.stack.regular,
});

export const inlineTags = style({
  display: "contents",
});

// The result's text, link, and reset share a line and wrap below it.
export const resultLine = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  columnGap: vars.space.element.regular,
  rowGap: vars.space.stack.tight,
});

// A tag keeps a row as tall as the field's text, so a wrapped row of
// tags does not touch the field's edge.
globalStyle(`${inlineTags} > *`, {
  marginBlock: `calc((${vars.size.interaction.regular} - ${vars.size.icon.l}) / 2 - ${vars.border.width.regular})`,
});

// The filter lines up with the search's input, not with a hint below it.
export const row = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "flex-start",
  gap: vars.space.element.regular,
});

// The search or the summary takes the room the filter leaves, so the
// filter stays at the end of the row, also on a phone. Where even that
// room would leave the search too narrow to read, the filter wraps below
// it. A summary is centred on the filter button's line.
export const lead = style({
  flex: `1 1 calc(${vars.size.content.sidebar} * 2 / 3)`,
  minWidth: 0,
  display: "flex",
  flexDirection: "column",
  justifyContent: "center",
  minHeight: vars.size.interaction.regular,
});

export const filterSlot = style({
  flex: "none",
});

// The summary and the tags after it share the line and wrap below it.
export const summaryLine = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: vars.space.stack.regular,
});

// The suggestions open below the field, over what follows it.
export const searchArea = style({
  position: "relative",
});

export const suggestionList = style({
  position: "absolute",
  insetInline: 0,
  insetBlockStart: `calc(100% + ${vars.space.stack.tight})`,
  zIndex: 1,
  display: "flex",
  flexDirection: "column",
  maxHeight: `calc(${vars.size.interaction.touch} * 7)`,
  overflowY: "auto",
  padding: vars.space.stack.tight,
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.m,
  boxShadow: vars.shadow.m,
  backgroundColor: vars.color.surfaceOverlay,
});

// A group's heading says what choosing its entries does.
export const suggestionGroup = style({
  display: "flex",
  flexDirection: "column",
});

export const groupHeading = style({
  paddingBlock: vars.space.stack.tight,
  paddingInline: vars.space.element.compact,
});
