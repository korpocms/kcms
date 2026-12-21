import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

const transition = `${vars.motion.duration.short} ${vars.motion.easing.standard}`;

export const field = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
});

export const control = style({
  display: "inline-flex",
  alignItems: "flex-start",
  gap: vars.space.element.compact,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.body,
  fontWeight: vars.font.weight.body,
  lineHeight: vars.font.lineHeight.body,
  color: vars.color.onSurface,
  cursor: "pointer",
  selectors: {
    "&[data-disabled]": {
      color: vars.color.onDisabled,
      cursor: "not-allowed",
    },
  },
});

// As tall as one line of the label, so the track stays centred on the
// first line when the label wraps.
export const line = style({
  display: "flex",
  alignItems: "center",
  height: "1lh",
  flexShrink: 0,
});

// The track is as wide as the thumb's two positions; its transparent
// border insets the thumb and keeps the edge visible in forced colours.
export const track = style({
  display: "flex",
  alignItems: "center",
  boxSizing: "content-box",
  width: `calc(${vars.size.icon.s} + ${vars.size.icon.s})`,
  height: vars.size.icon.s,
  border: `${vars.border.width.strong} solid transparent`,
  borderRadius: vars.radius.full,
  backgroundColor: vars.color.outline,
  transition: `background-color ${transition}`,
  selectors: {
    [`${control}[data-hovered] &`]: {
      backgroundColor: vars.color.onSurfaceMuted,
    },
    [`${control}[data-selected] &`]: {
      backgroundColor: vars.color.primary,
    },
    [`${control}[data-selected][data-hovered] &`]: {
      backgroundColor: vars.color.primaryHover,
    },
    [`${control}[data-focus-visible] &`]: {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: vars.focus.offset,
    },
    [`${control}[data-disabled] &`]: {
      backgroundColor: vars.color.disabled,
      borderColor: vars.color.onDisabled,
    },
  },
  "@media": {
    "(prefers-reduced-motion: reduce)": { transition: "none" },
  },
});

export const thumb = style({
  width: vars.size.icon.s,
  height: vars.size.icon.s,
  borderRadius: vars.radius.full,
  boxShadow: vars.shadow.s,
  backgroundColor: vars.color.surface,
  transition: `transform ${transition}, background-color ${transition}`,
  selectors: {
    [`${control}[data-selected] &`]: {
      backgroundColor: vars.color.onPrimary,
      transform: `translateX(${vars.size.icon.s})`,
    },
    [`${control}[data-disabled] &`]: {
      backgroundColor: vars.color.onDisabled,
      boxShadow: "none",
    },
  },
  "@media": {
    "(prefers-reduced-motion: reduce)": { transition: "none" },
  },
});

export const description = style({
  // Lines the description up with the label, past the track and the gap.
  paddingInlineStart: `calc(${vars.size.icon.s} + ${vars.size.icon.s} + ${vars.border.width.strong} + ${vars.border.width.strong} + ${vars.space.element.compact})`,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.bodySmall,
  fontWeight: vars.font.weight.bodySmall,
  lineHeight: vars.font.lineHeight.bodySmall,
  color: vars.color.onSurfaceMuted,
});
