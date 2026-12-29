import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const list = style({
  display: "flex",
  flexDirection: "column",
  outline: "none",
});

// The rows of one frame, divided by lines, so a long list stays compact.
export const row = style({
  display: "flex",
  alignItems: "center",
  gap: vars.space.element.compact,
  minHeight: vars.size.interaction.touch,
  paddingBlock: vars.space.stack.regular,
  paddingInline: vars.space.element.compact,
  borderWidth: `0 ${vars.border.width.regular} ${vars.border.width.regular}`,
  borderStyle: "solid",
  borderColor: vars.color.outlineSubtle,
  backgroundColor: vars.color.surfaceRaised,
  color: vars.color.onSurface,
  outline: "none",
  transition: `background-color ${vars.motion.duration.short} ${vars.motion.easing.standard}`,
  selectors: {
    "&:first-of-type": {
      borderTopWidth: vars.border.width.regular,
      borderStartStartRadius: vars.radius.m,
      borderStartEndRadius: vars.radius.m,
    },
    "&:last-of-type": {
      borderEndStartRadius: vars.radius.m,
      borderEndEndRadius: vars.radius.m,
    },
    "&[data-selection-mode]:not([data-disabled])": { cursor: "pointer" },
    "&[data-hovered]": { backgroundColor: vars.color.surfaceHover },
    "&[data-selected]": {
      backgroundColor: vars.color.selected,
      color: vars.color.onSelected,
    },
    "&[data-selected][data-hovered]": {
      backgroundColor: vars.color.selectedHover,
    },
    "&[data-dragging]": { backgroundColor: vars.color.surfaceMuted },
    // Drawn inside the edge, so the next row does not cover it.
    "&[data-focus-visible]": {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: `calc(${vars.focus.width} * -1)`,
    },
  },
  "@media": {
    "(prefers-reduced-motion: reduce)": { transition: "none" },
  },
});

export const handle = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0,
  width: vars.size.interaction.compact,
  height: vars.size.interaction.compact,
  padding: 0,
  border: "none",
  borderRadius: vars.radius.s,
  backgroundColor: "transparent",
  color: "inherit",
  cursor: "grab",
  outline: "none",
  selectors: {
    "&[data-focus-visible]": {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
    },
  },
});

export const handleGlyph = style({
  width: vars.size.icon.s,
  height: vars.size.icon.s,
});

export const text = style({
  display: "flex",
  flexDirection: "column",
  flex: 1,
  minWidth: 0,
});

export const firstLine = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: vars.space.element.compact,
});

export const label = style({
  fontSize: vars.font.size.label,
  fontWeight: vars.font.weight.label,
  lineHeight: vars.font.lineHeight.label,
});

// Muted, except on the selected row, whose tint needs one colour.
export const detail = style({
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
  color: vars.color.onSurfaceMuted,
  fontSize: vars.font.size.bodySmall,
  fontWeight: vars.font.weight.bodySmall,
  lineHeight: vars.font.lineHeight.bodySmall,
  selectors: {
    [`${row}[data-selected] &`]: { color: "inherit" },
  },
});

export const end = style({
  display: "flex",
  alignItems: "center",
  flexShrink: 0,
  gap: vars.space.stack.tight,
});

// Stronger than the lines between the rows, above the rows it touches.
export const dropIndicator = style({
  position: "relative",
  zIndex: 1,
  outline: `${vars.border.width.strong} solid ${vars.color.primary}`,
  selectors: {
    "&:not([data-drop-target])": { outline: "none" },
  },
});
