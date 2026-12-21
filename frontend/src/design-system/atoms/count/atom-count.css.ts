import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// A quiet pill that stays visible on the entry's hover and selected
// backgrounds through its edge; the purple stays for the selection.
export const badge = style({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0,
  minWidth: vars.size.icon.m,
  height: vars.size.icon.m,
  marginInlineStart: "auto",
  paddingInline: vars.space.stack.regular,
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.full,
  backgroundColor: vars.color.surfaceMuted,
  color: vars.color.onSurface,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.eyebrow,
  fontWeight: vars.font.weight.label,
  lineHeight: vars.font.lineHeight.eyebrow,
  fontVariantNumeric: "tabular-nums",
});
