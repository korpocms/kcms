import { globalStyle, style } from "@vanilla-extract/css";
import {
  chevron,
  labelSlot,
  trigger,
} from "../../atoms/popover/atom-popover.css.ts";
import {
  appearances,
  end,
} from "../../atoms/query-input/atom-query-input.css.ts";
import { vars } from "../../tokens/contract.css.ts";
import { themeIndependentValues } from "../../tokens/theme-values.ts";

// Container queries accept neither CSS variables nor calc() in
// vanilla-extract, so the width is computed from the value behind the
// token: below it, a search beside the labelled filter would be too
// narrow to read.
const sidebarWidth = themeIndependentValues.size.content.sidebar;
const compactRow = `(width < ${Number.parseFloat(sidebarWidth) * 1.25}${sidebarWidth.replace(/^[\d.]+/, "")})`;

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
  containerType: "inline-size",
  display: "flex",
  alignItems: "flex-start",
  gap: vars.space.element.regular,
});

// The search or the summary takes the room the filter leaves, so the
// filter stays at the end of the row, also on a phone. A summary is
// centred on the filter button's line.
export const lead = style({
  flex: "1 1 0",
  minWidth: 0,
  display: "flex",
  flexDirection: "column",
  justifyContent: "center",
  minHeight: vars.size.interaction.regular,
});

export const filterSlot = style({
  flex: "none",
});

// In a narrow row the filter shrinks to its icon, so the search keeps the
// room; the label still names the button for assistive technology, and
// the tint still shows that filters apply. The hint of the shortcut goes
// too, as it would cover the search's text. The button turns square.
globalStyle(`${filterSlot} ${trigger}`, {
  "@container": {
    [compactRow]: {
      paddingInline: `calc((${vars.size.interaction.regular} - ${vars.size.icon.s}) / 2 - ${vars.border.width.regular})`,
    },
  },
});

globalStyle(`${filterSlot} ${labelSlot}`, {
  "@container": {
    [compactRow]: {
      position: "absolute",
      width: 1,
      height: 1,
      overflow: "hidden",
      clipPath: "inset(50%)",
      whiteSpace: "nowrap",
    },
  },
});

// The chevron shares its class with the icon, so it is told apart as the
// last one.
globalStyle(`${filterSlot} ${chevron}:last-child`, {
  "@container": { [compactRow]: { display: "none" } },
});

globalStyle(`${row} ${appearances.field}:not(:focus-within) > ${end}`, {
  "@container": { [compactRow]: { display: "none" } },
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
