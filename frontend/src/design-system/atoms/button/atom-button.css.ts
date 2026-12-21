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
  paddingBlock: vars.space.element.compact,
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
  transition: `background-color ${vars.motion.duration.short} ${vars.motion.easing.standard}`,
  outline: "none",
  selectors: {
    "&[data-focus-visible]": {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: vars.focus.offset,
    },
    "&[data-pending]": { cursor: "progress" },
    "&[data-disabled]": { cursor: "not-allowed" },
  },
  "@media": {
    "(prefers-reduced-motion: reduce)": { transition: "none" },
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
): StyleRule {
  return {
    backgroundColor: background,
    color: foreground,
    selectors: {
      "&[data-hovered], &[data-pressed]": { backgroundColor: hovered },
      "&[data-disabled]": {
        backgroundColor: disabledBackground,
        color: vars.color.onDisabled,
      },
    },
  };
}

const roleStyles: Record<ButtonRole, StyleRule> = {
  primary: colors(
    vars.color.primary,
    vars.color.onPrimary,
    vars.color.primaryHover,
    vars.color.disabled,
  ),
  secondary: colors(
    vars.color.primaryContainer,
    vars.color.onPrimaryContainer,
    vars.color.primaryContainerHover,
    vars.color.disabled,
  ),
  quiet: colors(
    "transparent",
    vars.color.primary,
    vars.color.surfaceHover,
    "transparent",
  ),
  danger: colors(
    vars.color.danger,
    vars.color.onDanger,
    vars.color.dangerHover,
    vars.color.disabled,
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
