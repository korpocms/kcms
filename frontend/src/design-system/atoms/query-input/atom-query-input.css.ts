import { type StyleRule, style, styleVariants } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import type { QueryInputAppearanceRole } from "./roles/query-input-appearance-role.ts";
import type { QueryMarkRole } from "./roles/query-mark-role.ts";

const row: StyleRule = {
  display: "flex",
  alignItems: "center",
  gap: vars.space.stack.regular,
  width: "100%",
  minWidth: 0,
  color: vars.color.onSurface,
};

export const appearances = styleVariants<
  Record<QueryInputAppearanceRole, StyleRule>
>({
  field: {
    ...row,
    minHeight: vars.size.interaction.regular,
    paddingInline: vars.space.element.compact,
    border: `${vars.border.width.regular} solid ${vars.color.outline}`,
    borderRadius: vars.radius.m,
    boxShadow: vars.shadow.s,
    backgroundColor: vars.color.surface,
    transition: `border-color ${vars.motion.duration.short} ${vars.motion.easing.standard}`,
    selectors: {
      "&:hover": { borderColor: vars.color.onSurfaceMuted },
      "&:focus-within": {
        outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
        outlineOffset: vars.focus.offset,
      },
    },
    "@media": {
      "(prefers-reduced-motion: reduce)": { transition: "none" },
    },
  },
  plain: { ...row, gap: vars.space.element.regular },
});

export const icon = style({
  flexShrink: 0,
  width: vars.size.icon.s,
  height: vars.size.icon.s,
  color: vars.color.onSurfaceMuted,
  selectors: {
    [`${appearances.plain} > &`]: {
      width: vars.size.icon.l,
      height: vars.size.icon.l,
    },
  },
});

export const start = style({
  display: "flex",
  flexShrink: 0,
  alignItems: "center",
  maxWidth: "50%",
});

// The input and the marks lie on top of each other in one cell. The input
// draws only its caret and its selection; the marks above it draw the
// text in the same font at the same place, so the input stays an ordinary
// text field and its selection shows behind the text.
export const layers = style({
  display: "grid",
  flex: 1,
  minWidth: 0,
});

const text: Record<QueryInputAppearanceRole, StyleRule> = {
  field: {
    paddingBlock: vars.space.stack.tight,
    fontSize: vars.font.size.body,
    lineHeight: vars.font.lineHeight.body,
  },
  plain: {
    paddingBlock: vars.space.stack.regular,
    fontSize: vars.font.size.title,
    lineHeight: vars.font.lineHeight.title,
  },
};

const shared: StyleRule = {
  gridArea: "1 / 1",
  minWidth: 0,
  margin: 0,
  paddingInline: 0,
  border: "none",
  fontFamily: vars.font.family.text,
  fontWeight: vars.font.weight.body,
  letterSpacing: "normal",
  wordSpacing: "normal",
};

export const overlay = style({
  ...shared,
  overflow: "hidden",
  whiteSpace: "pre",
  pointerEvents: "none",
  color: vars.color.onSurface,
});

export const overlays = styleVariants(text);

export const input = style({
  ...shared,
  backgroundColor: "transparent",
  color: "transparent",
  caretColor: vars.color.onSurface,
  outline: "none",
  selectors: {
    "&::placeholder": { color: vars.color.onSurfaceMuted },
    "&::selection": {
      backgroundColor: vars.color.selectedHover,
      color: "transparent",
    },
    // The browser's clear button of a search input would double Escape.
    "&::-webkit-search-cancel-button": { display: "none" },
  },
});

export const inputs = styleVariants(text);

// Marks change neither size nor weight, so the text keeps the width the
// input gives it. Besides the colour, a keyword is tinted, a value
// underlined, and a problem underlined with a wavy line.
export const marks = styleVariants<Record<QueryMarkRole, StyleRule>>({
  keyword: {
    borderRadius: vars.radius.s,
    backgroundColor: vars.color.selected,
    color: vars.color.onSelected,
  },
  value: {
    color: vars.color.primary,
    textDecorationLine: "underline",
    textDecorationColor: vars.color.primary,
    textUnderlineOffset: vars.border.width.strong,
  },
  problem: {
    color: vars.color.danger,
    textDecorationLine: "underline",
    textDecorationStyle: "wavy",
    textDecorationColor: vars.color.danger,
    textUnderlineOffset: vars.border.width.strong,
  },
});
