import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const grid = style({
  display: "flex",
  flexDirection: "column",
  minBlockSize: vars.size.page.minHeight,
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.m,
  overflow: "hidden",
  backgroundColor: vars.color.surface,
});

const columns = {
  display: "grid",
  gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
} as const;

export const weekdays = style({
  ...columns,
  borderBlockEnd: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
});

export const weekday = style({
  paddingBlock: vars.space.stack.tight,
  paddingInline: vars.space.element.compact,
});

export const dayList = style({
  ...columns,
  flex: 1,
  gridAutoRows: "1fr",
  margin: 0,
  padding: 0,
  listStyle: "none",
});

// Only lines between the weeks: the days of a week read as one row.
export const cell = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
  minWidth: 0,
  padding: vars.space.element.compact,
  borderBlockEnd: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
});

export const blank = style([
  cell,
  { backgroundColor: vars.color.surfaceMuted },
]);

export const openableCell = style({
  cursor: "pointer",
  transition: `background-color ${vars.motion.duration.short} ${vars.motion.easing.standard}`,
  selectors: {
    // An entry under the pointer is the click target, not the day.
    "&:hover:not(:has(a:hover, button:hover))": {
      backgroundColor: vars.color.surfaceHover,
    },
  },
  "@media": {
    "(prefers-reduced-motion: reduce)": { transition: "none" },
  },
});

export const dayHead = style({
  display: "flex",
  alignItems: "center",
  gap: vars.space.element.compact,
  minWidth: 0,
});

export const holidayName = style({
  minWidth: 0,
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
  paddingInline: vars.space.element.compact,
  borderRadius: vars.radius.s,
  backgroundColor: vars.color.surfaceMuted,
});

// The number of a day sits in a small circle, so today can fill it.
export const dayNumber = style({
  alignSelf: "flex-start",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0,
  minInlineSize: vars.size.icon.l,
  blockSize: vars.size.icon.l,
  paddingInline: vars.space.stack.tight,
  borderRadius: vars.radius.full,
  color: vars.color.onSurfaceMuted,
});

// Today stands out from the whole month: its number filled with the
// primary colour.
export const today = style({
  backgroundColor: vars.color.primary,
  color: vars.color.onPrimary,
});

export const chipList = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
  margin: 0,
  padding: 0,
  listStyle: "none",
});
