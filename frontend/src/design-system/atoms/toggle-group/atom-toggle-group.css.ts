import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// A segmented control: the options sit in a quiet track as tall as a
// button. The chosen one is raised out of it with a strong edge, bold
// type, and the primary colour, so it stands out at 3:1 or more and not
// by a white fill alone, which barely differs from the track.
export const group = style({
  display: "inline-flex",
  alignItems: "stretch",
  gap: vars.border.width.strong,
  minHeight: vars.size.interaction.regular,
  padding: vars.border.width.strong,
  borderRadius: vars.radius.m,
  backgroundColor: vars.color.surfaceMuted,
  "@media": {
    // A finger needs a larger target than a mouse pointer.
    "(pointer: coarse)": { minHeight: vars.size.interaction.touch },
  },
});

const innerRadius = `calc(${vars.radius.m} - ${vars.border.width.strong})`;

export const option = style({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: vars.space.stack.regular,
  paddingInline: vars.space.element.relaxed,
  // A transparent border keeps each option's edge in forced colours modes.
  border: `${vars.border.width.regular} solid transparent`,
  borderRadius: innerRadius,
  backgroundColor: "transparent",
  color: vars.color.onSurfaceMuted,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.label,
  fontWeight: vars.font.weight.label,
  lineHeight: vars.font.lineHeight.label,
  whiteSpace: "nowrap",
  cursor: "pointer",
  outline: "none",
  transition: `background-color ${vars.motion.duration.short} ${vars.motion.easing.standard}, color ${vars.motion.duration.short} ${vars.motion.easing.standard}`,
  selectors: {
    "&[data-hovered], &[data-pressed]": {
      color: vars.color.onSurface,
    },
    "&[data-selected]": {
      borderColor: vars.color.outline,
      backgroundColor: vars.color.surface,
      boxShadow: vars.shadow.s,
      color: vars.color.primary,
      fontWeight: vars.font.weight.title,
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
  minWidth: `calc(${vars.size.interaction.regular} - 2 * ${vars.border.width.strong})`,
  paddingInline: vars.space.stack.tight,
  "@media": {
    "(pointer: coarse)": {
      minWidth: `calc(${vars.size.interaction.touch} - 2 * ${vars.border.width.strong})`,
    },
  },
});

export const icon = style({
  display: "block",
  flexShrink: 0,
  width: vars.size.icon.s,
  height: vars.size.icon.s,
});
