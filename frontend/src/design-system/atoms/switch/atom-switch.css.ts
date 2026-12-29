import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

const transition = `${vars.motion.duration.short} ${vars.motion.easing.standard}`;

export const control = style({
  // Holds the hidden input, which otherwise makes the document scroll.
  position: "relative",
  display: "flex",
  alignItems: "flex-start",
  gap: vars.space.element.regular,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.label,
  fontWeight: vars.font.weight.label,
  lineHeight: vars.font.lineHeight.label,
  color: vars.color.onSurface,
  cursor: "pointer",
  selectors: {
    "&[data-disabled]": {
      color: vars.color.onDisabled,
      cursor: "not-allowed",
    },
  },
});

export const label = style({
  flexGrow: 1,
  minWidth: 0,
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
