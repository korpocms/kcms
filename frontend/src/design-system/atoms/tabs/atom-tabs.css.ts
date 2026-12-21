import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const tabs = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.loose,
});

export const list = style({
  display: "flex",
  gap: vars.space.element.relaxed,
  borderBlockEnd: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  overflowX: "auto",
});

export const tab = style({
  display: "flex",
  alignItems: "center",
  minHeight: vars.size.interaction.regular,
  // The bar under the selected tab covers the divider of the list.
  marginBlockEnd: `calc(${vars.border.width.regular} * -1)`,
  paddingInline: vars.space.stack.tight,
  borderBlockEnd: `${vars.border.width.strong} solid transparent`,
  color: vars.color.onSurfaceMuted,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.label,
  fontWeight: vars.font.weight.label,
  lineHeight: vars.font.lineHeight.label,
  whiteSpace: "nowrap",
  cursor: "pointer",
  outline: "none",
  transition: `color ${vars.motion.duration.short} ${vars.motion.easing.standard}`,
  selectors: {
    "&[data-hovered]": { color: vars.color.onSurface },
    "&[data-selected]": {
      color: vars.color.onSurface,
      borderBlockEndColor: vars.color.primary,
    },
    "&[data-focus-visible]": {
      borderRadius: vars.radius.s,
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: `calc(${vars.focus.width} * -1)`,
    },
  },
  "@media": {
    "(prefers-reduced-motion: reduce)": { transition: "none" },
  },
});

export const panel = style({
  borderRadius: vars.radius.m,
  outline: "none",
  selectors: {
    "&[data-focus-visible]": {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: vars.focus.offset,
    },
  },
});
