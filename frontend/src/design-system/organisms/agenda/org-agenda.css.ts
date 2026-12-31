import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import { themeIndependentValues } from "../../tokens/theme-values.ts";

// Container queries accept no CSS variables, so the width comes from the
// value behind the token: in an agenda narrower than a narrow column, such
// as on a phone, the badges would squeeze the text beside them.
const narrowAgenda = `(width < ${themeIndependentValues.size.content.narrow})`;

// Entries stand apart by space, not by lines or a frame: the page card
// around them is frame enough.
export const agenda = style({
  containerType: "inline-size",
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
  margin: 0,
  padding: 0,
  listStyle: "none",
});

// The title's link stretches over the whole entry, so the entry answers
// to the pointer as one large target, which older users hit more easily.
export const entry = style({
  position: "relative",
  display: "flex",
  alignItems: "center",
  gap: vars.space.element.regular,
  padding: vars.space.stack.regular,
  borderRadius: vars.radius.m,
  transition: `background-color ${vars.motion.duration.short} ${vars.motion.easing.standard}`,
  selectors: {
    "&:hover": { backgroundColor: vars.color.surfaceHover },
  },
  "@media": {
    "(prefers-reduced-motion: reduce)": { transition: "none" },
  },
});

// In a narrow agenda the badges take a row of their own below the text.
export const badgedEntry = style({
  "@container": {
    [narrowAgenda]: {
      display: "grid",
      gridTemplateColumns: "auto minmax(0, 1fr)",
      alignItems: "start",
      rowGap: vars.space.stack.tight,
    },
  },
});

// Past entries stay readable; only their leaf steps back to an outline.
export const mutedEntry = style({});

// The entry open beside the agenda, such as in a record panel. A ring
// inside the edge marks it also without telling colours apart.
export const selectedEntry = style({
  backgroundColor: vars.color.selected,
  outline: `${vars.border.width.strong} solid ${vars.color.primary}`,
  outlineOffset: `calc(-1 * ${vars.border.width.strong})`,
  selectors: {
    "&:hover": { backgroundColor: vars.color.selectedHover },
  },
  "@media": {
    "(forced-colors: active)": { outlineColor: "Highlight" },
  },
});

// A small calendar leaf: the day over its weekday, in a square block
// that widens for a date with its month. Digits of one width keep the
// leaves of a list equally wide, so the titles line up. The open entry
// fills it with the primary colour, its texts taking the block's colour.
export const date = style({
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0,
  boxSizing: "border-box",
  minInlineSize: vars.size.interaction.touch,
  minBlockSize: vars.size.interaction.touch,
  paddingInline: vars.space.stack.tight,
  borderRadius: vars.radius.m,
  backgroundColor: vars.color.surfaceMuted,
  color: vars.color.onSurface,
  fontVariantNumeric: "tabular-nums",
  selectors: {
    [`${mutedEntry} > &`]: {
      backgroundColor: "transparent",
      boxShadow: `inset 0 0 0 ${vars.border.width.regular} ${vars.color.outlineSubtle}`,
    },
    [`${selectedEntry} > &`]: {
      backgroundColor: vars.color.primary,
      color: vars.color.onPrimary,
      boxShadow: "none",
    },
  },
});

export const details = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
  flex: 1,
  minWidth: 0,
});

// Badges line up in a column at the end of the entry, so titles start
// at the same place in every row. In a narrow agenda they stand below the
// text instead, beside each other.
export const badgeList = style({
  display: "flex",
  flexDirection: "column",
  alignItems: "flex-end",
  flexShrink: 0,
  gap: vars.space.stack.tight,
  "@container": {
    [narrowAgenda]: {
      gridColumn: "2",
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
    },
  },
});

export const marker = style({
  display: "flex",
  alignItems: "center",
  gap: vars.space.stack.regular,
  paddingInline: vars.space.element.regular,
});

export const markerLine = style({
  flex: 1,
  borderBlockStart: `${vars.border.width.strong} solid ${vars.color.primary}`,
});

export const empty = style({
  padding: vars.space.element.regular,
  border: `${vars.border.width.regular} dashed ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.m,
  textAlign: "center",
});

// Inside another card, such as a data section, the empty agenda drops
// its dashed frame, so frames do not nest.
export const plain = style({
  border: "none",
  borderRadius: 0,
  backgroundColor: "transparent",
});
