import { type StyleRule, style, styleVariants } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import type { ButtonState } from "../button/state/button-state.ts";
import type { SplitButtonRole } from "./roles/split-button-role.ts";

// The group carries the shadow of both parts, so neither part casts it on
// the other.
export const group = style({
  display: "inline-flex",
  borderRadius: vars.radius.m,
  boxShadow: vars.shadow.s,
});

const groupStyles: Record<ButtonState, StyleRule> = {
  enabled: {},
  pending: {},
  disabled: { boxShadow: "none" },
};

export const groupStates = styleVariants(groupStyles);

const part = style({
  boxShadow: "none",
  selectors: {
    // The ring of the focused part lies above its sibling, not under it.
    "&[data-focus-visible]": { position: "relative", zIndex: 1 },
  },
});

// The main part has square end corners and no end border: the start
// border of the menu part is the line between them.
export const mainPart = style([
  part,
  {
    borderStartEndRadius: 0,
    borderEndEndRadius: 0,
    borderInlineEndWidth: 0,
  },
]);

/**
 * The menu part of a role: its divider, the colour it keeps while its
 * menu is open, and the colours of its role while the main action is
 * pending, so the whole button does not look switched off.
 */
function menuPartColors(
  divider: string,
  background: string,
  foreground: string,
  expanded: string,
): StyleRule {
  return {
    color: foreground,
    borderInlineStartColor: divider,
    selectors: {
      '&[aria-expanded="true"]': { backgroundColor: expanded },
      "&[data-disabled]": { borderInlineStartColor: vars.color.outlineSubtle },
      [`${groupStates.pending} &[data-disabled]`]: {
        backgroundColor: background,
        color: foreground,
        borderInlineStartColor: divider,
        cursor: "progress",
      },
    },
  };
}

// The menu part is as wide as it is high and shows only a chevron.
const menuPart = style([
  part,
  {
    flexShrink: 0,
    width: vars.size.interaction.regular,
    paddingInline: 0,
    borderStartStartRadius: 0,
    borderEndStartRadius: 0,
    "@media": {
      "(pointer: coarse)": { width: vars.size.interaction.touch },
    },
  },
]);

const menuPartStyles: Record<SplitButtonRole, StyleRule> = {
  primary: menuPartColors(
    `color-mix(in srgb, ${vars.color.onPrimary} 28%, ${vars.color.primary})`,
    vars.color.primary,
    vars.color.onPrimary,
    vars.color.primaryHover,
  ),
  secondary: menuPartColors(
    vars.color.outlineSubtle,
    vars.color.surface,
    vars.color.onSurfaceMuted,
    vars.color.surfaceHover,
  ),
};

export const menuParts = styleVariants(menuPartStyles, (rule) => [
  menuPart,
  rule,
]);
