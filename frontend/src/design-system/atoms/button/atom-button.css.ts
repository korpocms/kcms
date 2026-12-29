import {
  keyframes,
  type StyleRule,
  style,
  styleVariants,
} from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import type { ButtonRole } from "./roles/button-role.ts";

export const base = style({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: vars.space.stack.regular,
  minHeight: vars.size.interaction.regular,
  paddingBlock: vars.space.stack.tight,
  paddingInline: vars.space.element.relaxed,
  // A transparent border keeps the outline of the button visible in
  // forced colours modes, which drop background colours.
  border: `${vars.border.width.regular} solid transparent`,
  borderRadius: vars.radius.m,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.label,
  fontWeight: vars.font.weight.label,
  lineHeight: vars.font.lineHeight.label,
  cursor: "pointer",
  whiteSpace: "nowrap",
  transition: `background-color ${vars.motion.duration.short} ${vars.motion.easing.standard}`,
  outline: "none",
  selectors: {
    "&[data-focus-visible]": {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: vars.focus.offset,
    },
    "&[data-pending]": { cursor: "progress" },
    '&[aria-pressed="true"]': {
      backgroundColor: vars.color.selected,
      color: vars.color.onSelected,
    },
    '&[aria-pressed="true"][data-hovered], &[aria-pressed="true"][data-pressed]':
      { backgroundColor: vars.color.selectedHover },
    // aria-disabled marks a disabled button that stays focusable; React
    // Aria also sets it on a pending button, which keeps its look.
    '&[data-disabled], &[aria-disabled="true"]:not([data-pending])': {
      cursor: "not-allowed",
    },
  },
  "@media": {
    "(prefers-reduced-motion: reduce)": { transition: "none" },
    // A finger needs a larger target than a mouse pointer.
    "(pointer: coarse)": { minHeight: vars.size.interaction.touch },
  },
});

/**
 * The colours of a role: at rest, while hovered or pressed, and while
 * disabled. A pending button keeps the colours of its role, so it does
 * not look like it was switched off.
 */
function colors(
  background: string,
  foreground: string,
  hovered: string,
  disabledBackground: string,
  edge: Pick<StyleRule, "borderColor" | "boxShadow"> = {},
): StyleRule {
  return {
    ...edge,
    backgroundColor: background,
    color: foreground,
    selectors: {
      "&[data-hovered], &[data-pressed]": { backgroundColor: hovered },
      '&[data-disabled], &[aria-disabled="true"]:not([data-pending])': {
        backgroundColor: disabledBackground,
        color: vars.color.onDisabled,
      },
    },
  };
}

// A filled button gets the same subtle edge as the secondary one, so all
// buttons in a row look the same height; without it a bright fill on a
// dark surface reads larger than an outlined button beside it.
const FILLED_EDGE = {
  borderColor: vars.color.outlineSubtle,
  boxShadow: vars.shadow.s,
};

// Only the primary button has the primary colour; further actions stay neutral, so the
// one main action of a view stands out.
const roleStyles: Record<ButtonRole, StyleRule> = {
  primary: colors(
    vars.color.primary,
    vars.color.onPrimary,
    vars.color.primaryHover,
    vars.color.disabled,
    FILLED_EDGE,
  ),
  secondary: colors(
    vars.color.surface,
    vars.color.onSurface,
    vars.color.surfaceHover,
    vars.color.disabled,
    { borderColor: vars.color.outlineSubtle, boxShadow: vars.shadow.s },
  ),
  quiet: colors(
    "transparent",
    vars.color.onSurface,
    vars.color.surfaceHover,
    "transparent",
  ),
  danger: colors(
    vars.color.danger,
    vars.color.onDanger,
    vars.color.dangerHover,
    vars.color.disabled,
    FILLED_EDGE,
  ),
};

export const roles = styleVariants(roleStyles);

const spin = keyframes({
  from: { transform: "rotate(0turn)" },
  to: { transform: "rotate(1turn)" },
});

/**
 * A ring with a gap, in the colour of the label, that turns while the
 * button is pending. Without motion it stands still; the label and the
 * busy state still say that the action is running.
 */
export const spinner = style({
  display: "block",
  flexShrink: 0,
  width: vars.size.icon.s,
  height: vars.size.icon.s,
  border: `${vars.border.width.strong} solid currentColor`,
  borderInlineEndColor: "transparent",
  borderRadius: vars.radius.full,
  animation: `${spin} ${vars.motion.duration.loop} ${vars.motion.easing.linear} infinite`,
  "@media": {
    "(prefers-reduced-motion: reduce)": { animation: "none" },
  },
});

// A button that shows only a glyph is as wide as it is high.
export const glyphOnly = style({
  minWidth: vars.size.interaction.regular,
  paddingInline: vars.space.stack.tight,
  "@media": {
    "(pointer: coarse)": { minWidth: vars.size.interaction.touch },
  },
});

export const icon = style({
  display: "block",
  flexShrink: 0,
  width: vars.size.icon.s,
  height: vars.size.icon.s,
});
