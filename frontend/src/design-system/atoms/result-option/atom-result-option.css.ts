import { type StyleRule, style, styleVariants } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import type { ResultOptionRole } from "./roles/result-option-role.ts";

const row: StyleRule = {
  display: "flex",
  alignItems: "center",
  gap: vars.space.element.regular,
  minHeight: vars.size.interaction.touch,
  paddingBlock: vars.space.stack.tight,
  paddingInline: vars.space.element.compact,
  borderRadius: vars.radius.m,
  color: vars.color.onSurface,
  textDecoration: "none",
  cursor: "pointer",
  outline: "none",
  // The active option keeps a frame, so it is found without colour.
  boxShadow: `inset 0 0 0 ${vars.border.width.regular} transparent`,
};

export const appearances = styleVariants<Record<ResultOptionRole, StyleRule>>({
  result: row,
  best: {
    ...row,
    paddingBlock: vars.space.stack.regular,
    backgroundColor: vars.color.surfaceMuted,
    boxShadow: `inset 0 0 0 ${vars.border.width.regular} ${vars.color.outlineSubtle}`,
  },
  more: {
    ...row,
    minHeight: vars.size.interaction.regular,
    color: vars.color.primary,
  },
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
  selectors: {
    [`${appearances.best} > &`]: {
      width: vars.size.interaction.regular,
      height: vars.size.interaction.regular,
      backgroundColor: vars.color.selected,
      color: vars.color.onSelected,
    },
  },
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

export const title = style({
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.body,
  fontWeight: vars.font.weight.body,
  lineHeight: vars.font.lineHeight.body,
  overflowWrap: "anywhere",
  selectors: {
    [`${appearances.best} &`]: {
      fontWeight: vars.font.weight.label,
    },
    [`${appearances.more} &`]: {
      fontWeight: vars.font.weight.label,
    },
  },
});

export const details = style({
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.bodySmall,
  fontWeight: vars.font.weight.bodySmall,
  lineHeight: vars.font.lineHeight.bodySmall,
  color: vars.color.onSurfaceMuted,
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
});

export const moreGlyph = style({
  flexShrink: 0,
  width: vars.size.icon.s,
  height: vars.size.icon.s,
});
