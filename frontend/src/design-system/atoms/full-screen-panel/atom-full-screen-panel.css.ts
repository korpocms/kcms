import { keyframes, type StyleRule, style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const iconButton = style({
  display: "inline-flex",
  flexShrink: 0,
  alignItems: "center",
  justifyContent: "center",
  width: vars.size.interaction.touch,
  height: vars.size.interaction.touch,
  // A transparent border keeps the edge visible in forced colours modes.
  border: `${vars.border.width.regular} solid transparent`,
  borderRadius: vars.radius.m,
  backgroundColor: "transparent",
  color: vars.color.onSurface,
  cursor: "pointer",
  outline: "none",
  transition: `background-color ${vars.motion.duration.short} ${vars.motion.easing.standard}`,
  selectors: {
    "&[data-hovered], &[data-pressed]": {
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

// The glyph and the dot share one box, so the dot sits on the glyph's
// top end corner.
export const glyphSlot = style({
  position: "relative",
  display: "block",
});

export const glyph = style({
  display: "block",
  width: vars.size.icon.l,
  height: vars.size.icon.l,
});

// A ring in the colour of the surface sets the dot off the glyph.
export const dot = style({
  position: "absolute",
  insetBlockStart: 0,
  insetInlineEnd: 0,
  width: vars.space.stack.regular,
  height: vars.space.stack.regular,
  borderRadius: vars.radius.full,
  backgroundColor: vars.color.primary,
  boxShadow: `0 0 0 ${vars.border.width.strong} ${vars.color.surface}`,
});

const fadeIn = keyframes({ from: { opacity: 0, translate: "0 2%" } });
const fadeOut = keyframes({ to: { opacity: 0, translate: "0 2%" } });

export const overlay = style({
  position: "fixed",
  inset: 0,
  zIndex: 1,
  display: "flex",
});

const reducedMotion: StyleRule["@media"] = {
  "(prefers-reduced-motion: reduce)": {
    selectors: {
      "&[data-entering], &[data-exiting]": { animation: "none" },
    },
  },
};

export const modal = style({
  display: "flex",
  flexDirection: "column",
  flex: 1,
  height: "100%",
  backgroundColor: vars.color.surface,
  color: vars.color.onSurface,
  outline: "none",
  selectors: {
    "&[data-entering]": {
      animation: `${fadeIn} ${vars.motion.duration.medium} ${vars.motion.easing.enter}`,
    },
    "&[data-exiting]": {
      animation: `${fadeOut} ${vars.motion.duration.short} ${vars.motion.easing.standard}`,
    },
  },
  "@media": reducedMotion,
});

export const dialog = style({
  display: "flex",
  flexDirection: "column",
  flex: 1,
  minHeight: 0,
  outline: "none",
});

export const header = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: vars.space.element.regular,
  paddingBlock: vars.space.stack.regular,
  paddingInlineStart: vars.space.element.relaxed,
  paddingInlineEnd: vars.space.stack.regular,
});

export const headerContent = style({
  flex: 1,
  minWidth: 0,
});

// The entries stack, one per line.
export const body = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
  flex: 1,
  minHeight: 0,
  overflowY: "auto",
  padding: vars.space.element.compact,
});

export const footer = style({
  padding: vars.space.element.compact,
  borderBlockStart: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
});
