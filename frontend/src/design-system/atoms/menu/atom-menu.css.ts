import {
  keyframes,
  type StyleRule,
  style,
  styleVariants,
} from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import type { MenuItemRole } from "./roles/menu-item-role.ts";
import type { MenuRole } from "./roles/menu-role.ts";

const trigger = style({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: vars.space.stack.regular,
  // A transparent border keeps the edge visible in forced colours modes.
  border: `${vars.border.width.regular} solid transparent`,
  borderRadius: vars.radius.m,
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
    "&[data-hovered], &[data-pressed], &[aria-expanded='true']": {
      backgroundColor: vars.color.surfaceHover,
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

const triggerStyles: Record<MenuRole, StyleRule> = {
  icon: {
    width: vars.size.interaction.compact,
    height: vars.size.interaction.compact,
    backgroundColor: "transparent",
  },
  button: {
    // As wide as its label, also in a column that stretches its children.
    width: "fit-content",
    minHeight: vars.size.interaction.regular,
    paddingBlock: vars.space.stack.tight,
    paddingInlineStart: vars.space.element.relaxed,
    paddingInlineEnd: vars.space.element.regular,
    backgroundColor: vars.color.surface,
    borderColor: vars.color.outlineSubtle,
    boxShadow: vars.shadow.s,
  },
  block: {
    width: "100%",
    minHeight: vars.size.interaction.regular,
    paddingBlock: vars.space.stack.tight,
    paddingInline: vars.space.element.compact,
    backgroundColor: "transparent",
    textAlign: "start",
    whiteSpace: "normal",
  },
};

export const triggers = styleVariants(triggerStyles, (rule) => [trigger, rule]);

export const icon = style({
  display: "block",
  flexShrink: 0,
  width: vars.size.icon.s,
  height: vars.size.icon.s,
});

export const chevron = style([icon, { color: vars.color.onSurfaceMuted }]);

export const triggerContent = style({
  display: "flex",
  alignItems: "center",
  gap: vars.space.stack.regular,
  flex: "1 1 0%",
  minInlineSize: 0,
});

const appear = keyframes({
  from: { opacity: 0 },
  to: { opacity: 1 },
});

export const popover = style({
  minWidth: vars.size.menu.minWidth,
  backgroundColor: vars.color.surfaceOverlay,
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.m,
  boxShadow: vars.shadow.m,
  outline: "none",
  selectors: {
    "&[data-entering]": {
      animation: `${appear} ${vars.motion.duration.short} ${vars.motion.easing.enter}`,
    },
  },
  "@media": {
    "(prefers-reduced-motion: reduce)": {
      selectors: { "&[data-entering]": { animation: "none" } },
    },
  },
});

// The menu of a block trigger is exactly as wide as the trigger, such as
// the account in a sidebar.
export const triggerWidePopover = style([
  popover,
  { width: "var(--trigger-width)", minWidth: 0 },
]);

export const menu = style({
  display: "flex",
  flexDirection: "column",
  padding: vars.space.stack.tight,
  maxHeight: "inherit",
  overflowY: "auto",
  outline: "none",
});

const item = style({
  display: "flex",
  alignItems: "center",
  minHeight: vars.size.interaction.compact,
  paddingInline: vars.space.element.compact,
  paddingInlineEnd: vars.space.element.relaxed,
  borderRadius: vars.radius.s,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.body,
  fontWeight: vars.font.weight.body,
  lineHeight: vars.font.lineHeight.body,
  whiteSpace: "nowrap",
  cursor: "default",
  outline: "none",
  selectors: {
    "&[data-focused], &[data-hovered]": {
      backgroundColor: vars.color.surfaceHover,
    },
    "&[data-disabled]": {
      color: vars.color.onDisabled,
    },
  },
});

const itemStyles: Record<MenuItemRole, StyleRule> = {
  default: { color: vars.color.onSurface },
  danger: { color: vars.color.danger },
};

export const items = styleVariants(itemStyles, (rule) => [item, rule]);

// An action with a description stacks the two, which may wrap, so a
// reason why it is disabled can be read in full.
const itemWithDescription = style([
  item,
  {
    flexDirection: "column",
    alignItems: "flex-start",
    justifyContent: "center",
    paddingBlock: vars.space.stack.tight,
    whiteSpace: "normal",
    maxWidth: `calc(${vars.size.interaction.regular} * 8)`,
  },
]);

export const itemsWithDescription = styleVariants(itemStyles, (rule) => [
  itemWithDescription,
  rule,
]);

export const description = style({
  fontSize: vars.font.size.bodySmall,
  fontWeight: vars.font.weight.bodySmall,
  lineHeight: vars.font.lineHeight.bodySmall,
  color: vars.color.onSurfaceMuted,
});

// The divider reaches the edges of the menu, through its padding.
export const separator = style({
  height: vars.border.width.regular,
  marginBlock: vars.space.stack.tight,
  marginInline: `calc(${vars.space.stack.tight} * -1)`,
  border: "none",
  backgroundColor: vars.color.outlineSubtle,
});
