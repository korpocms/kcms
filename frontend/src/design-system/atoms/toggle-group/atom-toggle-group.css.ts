import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// The group wears the edge of a secondary button, so it lines up with
// buttons in the same row.
export const group = style({
  display: "inline-flex",
  alignItems: "stretch",
  minHeight: vars.size.interaction.regular,
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.m,
  backgroundColor: vars.color.surface,
  boxShadow: vars.shadow.s,
});

const innerRadius = `calc(${vars.radius.m} - ${vars.border.width.regular})`;

export const option = style({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: vars.space.stack.regular,
  paddingInline: vars.space.element.relaxed,
  border: "none",
  borderInlineStart: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderRadius: 0,
  backgroundColor: "transparent",
  color: vars.color.onSurface,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.label,
  fontWeight: vars.font.weight.label,
  lineHeight: vars.font.lineHeight.label,
  whiteSpace: "nowrap",
  cursor: "pointer",
  outline: "none",
  transition: `background-color ${vars.motion.duration.short} ${vars.motion.easing.standard}`,
  selectors: {
    "&:first-child": {
      borderInlineStart: "none",
      borderStartStartRadius: innerRadius,
      borderEndStartRadius: innerRadius,
    },
    "&:last-child": {
      borderStartEndRadius: innerRadius,
      borderEndEndRadius: innerRadius,
    },
    "&[data-hovered], &[data-pressed]": {
      backgroundColor: vars.color.surfaceHover,
    },
    "&[data-selected]": {
      backgroundColor: vars.color.selected,
      color: vars.color.onSelected,
    },
    "&[data-selected][data-hovered], &[data-selected][data-pressed]": {
      backgroundColor: vars.color.selectedHover,
    },
    "&[data-focus-visible]": {
      position: "relative",
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: vars.focus.offset,
    },
  },
  "@media": {
    "(prefers-reduced-motion: reduce)": { transition: "none" },
    // Forced colours modes drop background colours, so the chosen segment
    // is marked with the system highlight instead.
    "(forced-colors: active)": {
      selectors: {
        "&[data-selected]": {
          backgroundColor: "Highlight",
          color: "HighlightText",
          forcedColorAdjust: "none",
        },
      },
    },
  },
});

// A segment that shows only a glyph is as wide as the group is high.
export const glyphOnly = style({
  minWidth: `calc(${vars.size.interaction.regular} - 2 * ${vars.border.width.regular})`,
  paddingInline: vars.space.stack.tight,
});

export const icon = style({
  display: "block",
  flexShrink: 0,
  width: vars.size.icon.s,
  height: vars.size.icon.s,
});
