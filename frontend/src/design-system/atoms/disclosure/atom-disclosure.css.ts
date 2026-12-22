import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// Looks like a navigation link, so the entry sits among the others.
export const trigger = style({
  display: "flex",
  alignItems: "center",
  gap: vars.space.element.compact,
  width: "100%",
  minHeight: vars.size.interaction.regular,
  margin: 0,
  paddingInline: vars.space.element.regular,
  border: "none",
  borderRadius: vars.radius.m,
  background: "none",
  color: vars.color.onSurfaceMuted,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.label,
  fontWeight: vars.font.weight.label,
  lineHeight: vars.font.lineHeight.label,
  textAlign: "start",
  cursor: "pointer",
  outline: "none",
  transition: `background-color ${vars.motion.duration.short} ${vars.motion.easing.standard}, color ${vars.motion.duration.short} ${vars.motion.easing.standard}`,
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

// Pushed to the end of the row; it turns over while the entries show.
export const chevron = style({
  width: vars.size.icon.s,
  height: vars.size.icon.s,
  marginInlineStart: "auto",
  flexShrink: 0,
  transition: `rotate ${vars.motion.duration.short} ${vars.motion.easing.standard}`,
  selectors: {
    '[aria-expanded="true"] > &': { rotate: "180deg" },
  },
  "@media": {
    "(prefers-reduced-motion: reduce)": { transition: "none" },
  },
});

// The entries below are indented, so they read as part of the area.
export const panel = style({
  paddingBlockStart: vars.space.stack.tight,
  paddingInlineStart: vars.space.element.regular,
});
