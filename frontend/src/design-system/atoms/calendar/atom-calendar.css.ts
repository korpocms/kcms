import { globalStyle, keyframes, style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

const appear = keyframes({
  from: { opacity: 0 },
  to: { opacity: 1 },
});

export const popover = style({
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

export const calendar = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.regular,
  padding: vars.space.element.compact,
  color: vars.color.onSurface,
  fontFamily: vars.font.family.text,
});

export const header = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: vars.space.stack.regular,
});

export const heading = style({
  margin: 0,
  fontSize: vars.font.size.label,
  fontWeight: vars.font.weight.label,
  lineHeight: vars.font.lineHeight.label,
});

const square = style({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: vars.size.interaction.compact,
  height: vars.size.interaction.compact,
  padding: 0,
  border: "none",
  borderRadius: vars.radius.s,
  backgroundColor: "transparent",
  color: vars.color.onSurface,
  cursor: "pointer",
  outline: "none",
  selectors: {
    "&[data-hovered], &[data-pressed]": {
      backgroundColor: vars.color.surfaceHover,
    },
    "&[data-focus-visible]": {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: vars.focus.offset,
    },
  },
});

export const nav = square;

export const icon = style({
  display: "block",
  width: vars.size.icon.s,
  height: vars.size.icon.s,
});

export const grid = style({
  borderCollapse: "collapse",
  fontSize: vars.font.size.bodySmall,
  lineHeight: vars.font.lineHeight.bodySmall,
});

globalStyle(`${grid} th`, {
  paddingBlockEnd: vars.space.stack.tight,
  color: vars.color.onSurfaceMuted,
  fontWeight: vars.font.weight.label,
});

export const cell = style([
  square,
  {
    fontVariantNumeric: "tabular-nums",
    selectors: {
      "&[data-outside-month]": { display: "none" },
      "&[data-selected]": {
        backgroundColor: vars.color.primary,
        color: vars.color.onPrimary,
      },
      "&[data-disabled]": { color: vars.color.onDisabled, cursor: "default" },
    },
  },
]);
