import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const list = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: vars.space.stack.regular,
  margin: 0,
  padding: 0,
  listStyle: "none",
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.bodySmall,
  fontWeight: vars.font.weight.bodySmall,
  lineHeight: vars.font.lineHeight.bodySmall,
});

export const crumb = style({
  display: "flex",
  alignItems: "center",
  gap: vars.space.stack.regular,
});

export const link = style({
  borderRadius: vars.radius.s,
  color: vars.color.onSurfaceMuted,
  textDecoration: "none",
  outline: "none",
  transition: `color ${vars.motion.duration.short} ${vars.motion.easing.standard}`,
  selectors: {
    "&[data-hovered]": { color: vars.color.onSurface },
    '&[aria-current="page"]': {
      color: vars.color.onSurface,
      fontWeight: vars.font.weight.label,
      cursor: "default",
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

export const separator = style({
  display: "block",
  flexShrink: 0,
  width: vars.size.icon.s,
  height: vars.size.icon.s,
  color: vars.color.onSurfaceMuted,
});
