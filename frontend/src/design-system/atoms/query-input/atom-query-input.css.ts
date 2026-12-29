import {
  globalStyle,
  type StyleRule,
  style,
  styleVariants,
} from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import { touchFieldText } from "../../tokens/field-text.ts";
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
    // Like the search input, so both searches look alike.
    border: `${vars.border.width.regular} solid ${vars.color.outline}`,
    borderRadius: vars.radius.m,
    backgroundColor: vars.color.surfaceMuted,
    transition: `background-color ${vars.motion.duration.short} ${vars.motion.easing.standard}`,
    selectors: {
      "&:hover": { backgroundColor: vars.color.surfaceHover },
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

// Chips before the text, such as filter tags, and the text wrap onto
// further rows beside the magnifier, and the field grows.
export const content = style({
  display: "flex",
  flex: 1,
  flexWrap: "wrap",
  alignItems: "center",
  columnGap: vars.space.stack.regular,
  minWidth: 0,
});

// On the first row, also when chips wrap onto further rows.
export const icon = style({
  flexShrink: 0,
  alignSelf: "flex-start",
  marginBlockStart: `calc((${vars.size.interaction.regular} - ${vars.size.icon.s}) / 2 - ${vars.border.width.regular})`,
  width: vars.size.icon.s,
  height: vars.size.icon.s,
  color: vars.color.onSurfaceMuted,
  selectors: {
    [`${appearances.plain} > &`]: {
      alignSelf: "center",
      marginBlockStart: 0,
      width: vars.size.icon.l,
      height: vars.size.icon.l,
    },
  },
});

// Each chip is an item of the content's row, so chips wrap one by one.
export const start = style({
  display: "contents",
});

// A chip keeps a row as tall as the text's, so a wrapped row of chips
// does not touch the field's edge.
globalStyle(`${start} > *`, {
  marginBlock: `calc((${vars.size.interaction.regular} - ${vars.size.icon.l}) / 2 - ${vars.border.width.regular})`,
});

// The input and the marks lie on top of each other in one cell. The input
// draws only its caret and its selection; the marks above it draw the
// text in the same font at the same place, so the input stays an ordinary
// text field and its selection shows behind the text.
// Keeps room to type beside chips; with less, the text wraps below them.
export const layers = style({
  display: "grid",
  flex: 1,
  minWidth: `calc(${vars.size.menu.minWidth} / 2)`,
});

const text: Record<QueryInputAppearanceRole, StyleRule> = {
  field: {
    paddingBlock: vars.space.stack.tight,
    fontSize: vars.font.size.body,
    lineHeight: vars.font.lineHeight.body,
    // The input and the marks above it must stay the same size.
    "@media": touchFieldText,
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
    // A placeholder longer than a phone's field, such as an example
    // query, ends in an ellipsis rather than mid-word; only while empty,
    // so typed text stays aligned with its marks.
    "&:placeholder-shown": { textOverflow: "ellipsis" },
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

// A hint such as a keyboard shortcut matters only while the input waits
// for focus, and only where a keyboard is likely, which a hovering
// pointer suggests.
export const end = style({
  display: "none",
  flexShrink: 0,
  "@media": {
    "(hover: hover)": {
      selectors: {
        [`${appearances.field}:not(:focus-within) > &`]: { display: "flex" },
      },
    },
  },
});
