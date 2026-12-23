import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const chip = style({
  display: "inline-flex",
  alignItems: "center",
  minHeight: vars.size.interaction.compact,
  margin: 0,
  paddingInline: vars.space.element.compact,
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.m,
  backgroundColor: vars.color.surfaceMuted,
  color: vars.color.onSurface,
  fontFamily: vars.font.family.mono,
  fontSize: vars.font.size.bodySmall,
  fontWeight: vars.font.weight.body,
  lineHeight: vars.font.lineHeight.bodySmall,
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
