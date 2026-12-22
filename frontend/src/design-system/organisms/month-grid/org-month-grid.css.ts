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

export const cell = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
  minWidth: 0,
  padding: vars.space.element.compact,
  borderInlineEnd: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderBlockEnd: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
});

export const blank = style([
  cell,
  { backgroundColor: vars.color.surfaceMuted },
]);

// Today stands out from the whole month: a tinted cell inside a frame
// in the primary colour, drawn inside so the grid lines stay put.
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

export const todayCell = style({
  backgroundColor: vars.color.selected,
  boxShadow: `inset 0 0 0 ${vars.border.width.strong} ${vars.color.primary}`,
});

export const dayHead = style({
  display: "flex",
  alignItems: "baseline",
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

export const today = style({
  alignSelf: "flex-start",
  paddingInline: vars.space.element.compact,
  borderRadius: vars.radius.full,
  backgroundColor: vars.color.selected,
});

export const chipList = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
  margin: 0,
  padding: 0,
  listStyle: "none",
});
