import { type StyleRule, style, styleVariants } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import type { ChipToneRole } from "./roles/chip-tone-role.ts";

export const chip = style({
  display: "flex",
  alignItems: "center",
  gap: vars.space.stack.tight,
  minWidth: 0,
  paddingBlock: vars.space.stack.tight,
  paddingInline: vars.space.element.compact,
  // A transparent border keeps the shape in forced colours modes; the
  // tone's tint draws the chip.
  border: `${vars.border.width.regular} solid transparent`,
  borderRadius: vars.radius.s,
  color: vars.color.onSurface,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.eyebrow,
  lineHeight: vars.font.lineHeight.label,
  textDecoration: "none",
  outline: "none",
  selectors: {
    "&[data-focus-visible]": {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: vars.focus.offset,
    },
    "&[data-hovered]": { borderColor: vars.color.outline },
  },
});

// In a day too narrow for the text beside the tick, such as on a phone,
// the tick moves below the text instead of squeezing it out.
export const marked = style({ flexWrap: "wrap" });

// The label above meta, taking the room the glyph and the tick leave.
export const lines = style({
  display: "flex",
  flexDirection: "column",
  flex: 1,
  minWidth: 0,
  selectors: {
    [`${marked} > &`]: { flexBasis: vars.size.interaction.touch },
  },
});

// Time and place: one line that shortens with an ellipsis. It keeps the
// tint's text colour, which is the pair that meets contrast on the tint;
// the lighter weight than the title sets it back.
export const meta = style({
  minWidth: 0,
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
});

// The title of a timed entry may take two lines before it shortens. A word
// longer than a line is hyphenated by the rules of the language, or broken
// anywhere where the browser has none.
export const title = style({
  display: "-webkit-box",
  overflow: "hidden",
  fontWeight: vars.font.weight.label,
  WebkitBoxOrient: "vertical",
  WebkitLineClamp: "2",
  hyphens: "auto",
  overflowWrap: "anywhere",
});

// The title of an all-day entry stays on one line next to its glyph.
export const oneLine = style({
  minWidth: 0,
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
  fontWeight: vars.font.weight.label,
});

export const icon = style({
  display: "block",
  flexShrink: 0,
  width: vars.size.icon.s,
  height: vars.size.icon.s,
});

// Every entry is tinted by its tone, a soft block on the day.
const tints: Record<ChipToneRole, StyleRule> = {
  primary: {
    backgroundColor: vars.color.selected,
    color: vars.color.onSelected,
  },
  neutral: {
    backgroundColor: vars.color.surfaceMuted,
    color: vars.color.onSurface,
  },
  danger: {
    backgroundColor: vars.color.dangerContainer,
    color: vars.color.onDangerContainer,
  },
};

// A timed entry also marks its tone with a stripe at the start, so it
// stands out from the quieter all-day bars.
const stripes: Record<ChipToneRole, string> = {
  primary: vars.color.primary,
  neutral: vars.color.onSurfaceMuted,
  danger: vars.color.danger,
};

export const timed = styleVariants(tints, (tint, tone) => [
  tint,
  {
    borderInlineStartWidth: vars.border.width.strong,
    borderInlineStartColor: stripes[tone],
  },
]);

// An all-day entry is a bar across the day, told apart by its glyph.
export const allDay = styleVariants(tints, (tint) => [
  tint,
  { borderRadius: vars.radius.m },
]);

export const struck = style({ textDecorationLine: "line-through" });

// A quiet entry gives up the tint and the stripe of its tone for a thin
// outline on the plain surface, so the tinted entries keep the focus.
export const quiet = style({
  borderWidth: vars.border.width.regular,
  borderColor: vars.color.outlineSubtle,
  backgroundColor: vars.color.surface,
  color: vars.color.onSurfaceMuted,
});

// Past and called-off entries fade: a dashed edge, stripe included, and
// quiet text, still readable against the day.
export const muted = style({
  borderStyle: "dashed",
  borderColor: vars.color.outline,
  backgroundColor: "transparent",
  color: vars.color.onSurfaceMuted,
});

// Declared last, so the open entry stays filled even while it is past.
export const selected = style({
  borderStyle: "solid",
  borderColor: vars.color.primary,
  backgroundColor: vars.color.primary,
  color: vars.color.onPrimary,
  selectors: {
    "&[data-hovered]": { borderColor: vars.color.primary },
  },
  "@media": {
    // Forced colours modes drop the fill, so the open entry takes the
    // system highlight instead.
    "(forced-colors: active)": {
      backgroundColor: "Highlight",
      color: "HighlightText",
      forcedColorAdjust: "none",
    },
  },
});

// The tick takes the colour of the text around it, which is readable on
// every ground; on the plain ground of a quiet entry it stands out in the
// primary colour.
export const mark = style({
  display: "block",
  flexShrink: 0,
  width: vars.size.icon.s,
  height: vars.size.icon.s,
  selectors: {
    [`${quiet}:not(${muted}):not(${selected}) > &`]: {
      color: vars.color.primary,
    },
  },
});
