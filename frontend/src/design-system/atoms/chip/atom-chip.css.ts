import { type StyleRule, style, styleVariants } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import type { ChipToneRole } from "./roles/chip-tone-role.ts";

export const chip = style({
  display: "flex",
  flexDirection: "column",
  minWidth: 0,
  paddingBlock: vars.space.stack.tight,
  paddingInline: vars.space.element.compact,
  border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
  borderRadius: vars.radius.s,
  backgroundColor: vars.color.surface,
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

// Time and place: one quiet line that shortens with an ellipsis.
export const meta = style({
  minWidth: 0,
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
  color: vars.color.onSurfaceMuted,
});

// The title of a timed entry may take two lines before it shortens.
export const title = style({
  display: "-webkit-box",
  overflow: "hidden",
  fontWeight: vars.font.weight.label,
  WebkitBoxOrient: "vertical",
  WebkitLineClamp: "2",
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

// A timed entry marks its tone with a stripe at the start.
const stripes: Record<ChipToneRole, string> = {
  primary: vars.color.primary,
  neutral: vars.color.onSurfaceMuted,
  danger: vars.color.danger,
};

export const timed = styleVariants(stripes, (stripe) => ({
  borderInlineStartWidth: vars.border.width.strong,
  borderInlineStartColor: stripe,
}));

// An all-day entry is a tinted bar across the day: quieter than a timed
// entry, told apart by its glyph.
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

export const allDay = styleVariants(tints, (tint) => [
  tint,
  {
    flexDirection: "row",
    alignItems: "center",
    gap: vars.space.stack.tight,
    borderColor: "transparent",
    borderRadius: vars.radius.m,
  },
]);

export const struck = style({ textDecorationLine: "line-through" });

// Past and called-off entries fade: a dashed edge, stripe included, and
// quiet text, still readable against the day.
export const muted = style({
  borderStyle: "dashed",
  borderColor: vars.color.outline,
  backgroundColor: "transparent",
  color: vars.color.onSurfaceMuted,
});
