import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// Like a result of the global search, so suggestions read the same.
export const option = style({
  display: "flex",
  alignItems: "center",
  gap: vars.space.element.regular,
  minHeight: vars.size.interaction.touch,
  paddingBlock: vars.space.stack.tight,
  paddingInline: vars.space.element.compact,
  borderRadius: vars.radius.m,
  color: vars.color.onSurface,
  cursor: "pointer",
  outline: "none",
  // The active option keeps a frame, so it is found without colour.
  boxShadow: `inset 0 0 0 ${vars.border.width.regular} transparent`,
});

export const active = style({
  backgroundColor: vars.color.surfaceHover,
  boxShadow: `inset 0 0 0 ${vars.border.width.strong} ${vars.color.focusRing}`,
});

export const glyphTile = style({
  display: "flex",
  flexShrink: 0,
  alignItems: "center",
  justifyContent: "center",
  width: vars.size.interaction.compact,
  height: vars.size.interaction.compact,
  borderRadius: vars.radius.m,
  backgroundColor: vars.color.surfaceMuted,
  color: vars.color.onSurfaceMuted,
});

export const glyph = style({
  width: vars.size.icon.s,
  height: vars.size.icon.s,
});

export const text = style({
  display: "flex",
  flexDirection: "column",
  flex: 1,
  minWidth: 0,
});

export const label = style({
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.body,
  fontWeight: vars.font.weight.body,
  lineHeight: vars.font.lineHeight.body,
  overflowWrap: "anywhere",
});

export const detail = style({
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.bodySmall,
  lineHeight: vars.font.lineHeight.bodySmall,
  color: vars.color.onSurfaceMuted,
});
