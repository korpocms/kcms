import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// A small cap with an edge, set in the monospace font so arrows and
// letters keep their width.
export const key = style({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0,
  minWidth: vars.size.icon.m,
  paddingInline: vars.space.stack.tight,
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.s,
  backgroundColor: vars.color.surfaceMuted,
  color: vars.color.onSurfaceMuted,
  fontFamily: vars.font.family.mono,
  fontSize: vars.font.size.eyebrow,
  fontWeight: vars.font.weight.label,
  lineHeight: vars.font.lineHeight.label,
  whiteSpace: "nowrap",
});
