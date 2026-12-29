import { style, styleVariants } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const badge = style({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0,
  minWidth: vars.size.icon.m,
  height: vars.size.icon.m,
  marginInlineStart: "auto",
  paddingInline: vars.space.stack.regular,
  borderRadius: vars.radius.full,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.eyebrow,
  fontWeight: vars.font.weight.label,
  lineHeight: vars.font.lineHeight.eyebrow,
  fontVariantNumeric: "tabular-nums",
});

// The neutral pill stays visible on the entry's hover and selected
// backgrounds through its edge, so the primary colour stays for the
// selection.
// The primary pill is filled in the primary colour, to stand out on a
// muted row.
export const tones = styleVariants({
  neutral: {
    border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
    backgroundColor: vars.color.surfaceMuted,
    color: vars.color.onSurface,
  },
  primary: {
    border: `${vars.border.width.regular} solid transparent`,
    backgroundColor: vars.color.primary,
    color: vars.color.onPrimary,
  },
});
