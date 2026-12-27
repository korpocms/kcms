import { type StyleRule, style, styleVariants } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import type { TableAlignRole } from "./roles/table-align-role.ts";

// Rows and cells draw their focus ring inside their own edge, so the
// container that clips the corners does not cut it off.
const insetFocusRing: StyleRule = {
  outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
  outlineOffset: `calc(${vars.focus.width} * -1)`,
};

// The table scrolls sideways on narrow screens instead of widening the
// page. It reaches out by the cells' padding, so the text of its first
// column lines up with the headings above it, and a lit row stands out
// around the text like a list entry.
export const container = style({
  marginInline: `calc(${vars.space.element.regular} * -1)`,
  overflowX: "auto",
});

export const table = style({
  width: "100%",
  // Separate cells can round their corners, which a hovered row needs.
  borderCollapse: "separate",
  borderSpacing: 0,
  fontFamily: vars.font.family.text,
  outline: "none",
  selectors: {
    "&[data-focus-visible]": insetFocusRing,
  },
});

export const column = style({
  height: vars.size.interaction.regular,
  paddingInline: vars.space.element.regular,
  borderBottom: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  color: vars.color.onSurfaceMuted,
  fontSize: vars.font.size.label,
  fontWeight: vars.font.weight.label,
  lineHeight: vars.font.lineHeight.label,
  whiteSpace: "nowrap",
  outline: "none",
  transition: `color ${vars.motion.duration.short} ${vars.motion.easing.standard}`,
  selectors: {
    "&[data-allows-sorting]": { cursor: "pointer" },
    "&[data-allows-sorting][data-hovered], &[data-sort-direction]": {
      color: vars.color.onSurface,
    },
    "&[data-focus-visible]": insetFocusRing,
  },
  "@media": {
    "(prefers-reduced-motion: reduce)": { transition: "none" },
  },
});

export const columnContent = style({
  display: "inline-flex",
  alignItems: "center",
  gap: vars.space.stack.tight,
});

export const sortGlyph = style({
  display: "block",
  flexShrink: 0,
  width: vars.size.icon.s,
  height: vars.size.icon.s,
});

export const row = style({
  color: vars.color.onSurface,
  outline: "none",
  selectors: {
    // Only rows that react show the hand; their cells light up (cell).
    "&[data-hovered]": { cursor: "pointer" },
    "&[data-focus-visible]": insetFocusRing,
  },
});

export const cell = style({
  paddingBlock: vars.space.element.compact,
  paddingInline: vars.space.element.regular,
  fontSize: vars.font.size.body,
  fontWeight: vars.font.weight.body,
  lineHeight: vars.font.lineHeight.body,
  verticalAlign: "middle",
  // A hairline above every row but the first keeps a wide table
  // scannable. A row that reacts lights up under the pointer, rounded
  // like a list entry, and a selected row is only tinted: its checkbox
  // carries the selection. Both hide the hairlines at their edges, which
  // would cut through the rounded corners.
  borderBlockStart: `${vars.border.width.regular} solid transparent`,
  transition: `background-color ${vars.motion.duration.short} ${vars.motion.easing.standard}`,
  selectors: {
    [`${row}:not(:first-child) > &`]: {
      borderBlockStartColor: vars.color.outlineSubtle,
    },
    [`${row}[data-hovered] > &, ${row}[data-selected] > &, ${row}[data-hovered] + ${row} > &, ${row}[data-selected] + ${row} > &`]:
      { borderBlockStartColor: "transparent" },
    [`${row}[data-hovered] > &`]: { backgroundColor: vars.color.surfaceHover },
    [`${row}[data-selected] > &`]: {
      backgroundColor: vars.color.surfaceMuted,
    },
    [`${row}[data-selected][data-hovered] > &`]: {
      backgroundColor: vars.color.surfaceHover,
    },
    "&:first-child": {
      borderStartStartRadius: vars.radius.m,
      borderEndStartRadius: vars.radius.m,
    },
    "&:last-child": {
      borderStartEndRadius: vars.radius.m,
      borderEndEndRadius: vars.radius.m,
    },
    "&[data-focus-visible]": insetFocusRing,
  },
  "@media": {
    "(prefers-reduced-motion: reduce)": { transition: "none" },
  },
  // Cells keep their content on one line, so amounts and dates never
  // break; a wide table scrolls sideways instead.
  whiteSpace: "nowrap",
  outline: "none",
});

const alignStyles: Record<TableAlignRole, StyleRule> = {
  start: { textAlign: "start" },
  // Tabular figures give every digit the same width, so numbers line up.
  end: { textAlign: "end", fontVariantNumeric: "tabular-nums" },
};

export const aligns = styleVariants(alignStyles);

// The checkbox column is only as wide as its checkbox.
export const selectionCell = style({
  width: "1%",
  paddingInlineEnd: 0,
});

export const checkbox = style({
  display: "flex",
  alignItems: "center",
  cursor: "pointer",
  outline: "none",
});

export const checkboxBox = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  width: vars.size.icon.s,
  height: vars.size.icon.s,
  border: `${vars.border.width.regular} solid ${vars.color.outline}`,
  borderRadius: vars.radius.s,
  backgroundColor: vars.color.surface,
  color: vars.color.onPrimary,
  selectors: {
    [`${checkbox}[data-selected] &, ${checkbox}[data-indeterminate] &`]: {
      borderColor: vars.color.primary,
      backgroundColor: vars.color.primary,
    },
    [`${checkbox}[data-focus-visible] &`]: {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: vars.focus.offset,
    },
  },
});

export const checkboxGlyph = style({
  display: "block",
  width: "100%",
  height: "100%",
});

export const empty = style({
  paddingBlock: vars.space.stack.loose,
  paddingInline: vars.space.element.relaxed,
});

// The column of the expand buttons is only as wide as its button.
export const toggleCell = style({
  width: "1%",
  paddingInlineEnd: 0,
});

// The handle column is only as wide as its handle.
export const dragCell = style({
  width: "1%",
  paddingInlineEnd: 0,
});

export const toggle = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  width: vars.size.interaction.compact,
  height: vars.size.interaction.compact,
  padding: 0,
  // A transparent border keeps the edge visible in forced colours modes.
  border: `${vars.border.width.regular} solid transparent`,
  borderRadius: vars.radius.m,
  backgroundColor: "transparent",
  color: vars.color.onSurfaceMuted,
  cursor: "pointer",
  outline: "none",
  transition: `background-color ${vars.motion.duration.short} ${vars.motion.easing.standard}`,
  selectors: {
    "&[data-hovered], &[data-pressed]": {
      backgroundColor: vars.color.surfaceHover,
      color: vars.color.onSurface,
    },
    "&[data-focus-visible]": {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: vars.focus.offset,
    },
  },
  "@media": {
    "(prefers-reduced-motion: reduce)": { transition: "none" },
  },
});

export const toggleGlyph = style({
  display: "block",
  width: vars.size.icon.s,
  height: vars.size.icon.s,
});

// The detail reads as part of the row above it: no line between them, no
// hover of its own.
export const detailRow = style({
  color: vars.color.onSurface,
  outline: "none",
  selectors: {
    "&[data-focus-visible]": insetFocusRing,
  },
});

export const detailCell = style({
  paddingBlockEnd: vars.space.element.regular,
  paddingInline: vars.space.element.regular,
  fontSize: vars.font.size.body,
  fontWeight: vars.font.weight.body,
  lineHeight: vars.font.lineHeight.body,
  outline: "none",
  selectors: {
    "&[data-focus-visible]": insetFocusRing,
  },
});

// Without a width of its own the detail never widens the table; it fills
// the row and scrolls sideways when its content is wider.
export const detailContent = style({
  width: 0,
  minWidth: "100%",
  overflowX: "auto",
});

export const dragHandle = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  width: vars.size.icon.m,
  height: vars.size.icon.m,
  padding: 0,
  border: "none",
  borderRadius: vars.radius.s,
  backgroundColor: "transparent",
  color: vars.color.onSurfaceMuted,
  cursor: "grab",
  outline: "none",
  selectors: {
    "&[data-focus-visible]": {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
    },
  },
});

export const dropIndicator = style({
  outline: `${vars.border.width.regular} solid ${vars.color.primary}`,
  selectors: {
    "&:not([data-drop-target])": { outline: "none" },
  },
});

// Read by assistive technology only; the handles speak for themselves.
export const hiddenLabel = style({
  position: "absolute",
  width: 1,
  height: 1,
  overflow: "hidden",
  clipPath: "inset(50%)",
  whiteSpace: "nowrap",
});
