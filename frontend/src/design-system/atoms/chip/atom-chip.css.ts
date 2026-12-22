import { type StyleRule, style, styleVariants } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import type { ChipToneRole } from "./roles/chip-tone-role.ts";

export const chip = style({
  display: "flex",
  alignItems: "center",
  gap: vars.space.stack.tight,
  minWidth: 0,
  paddingInline: vars.space.element.compact,
  border: `${vars.border.width.regular} solid transparent`,
  borderRadius: vars.radius.s,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.eyebrow,
  fontWeight: vars.font.weight.label,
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

// The label shortens with an ellipsis next to the glyph.
export const text = style({
  minWidth: 0,
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
});

export const icon = style({
  display: "block",
  flexShrink: 0,
  width: vars.size.icon.s,
  height: vars.size.icon.s,
});

const toneStyles: Record<ChipToneRole, StyleRule> = {
  primary: {
    backgroundColor: vars.color.selected,
    color: vars.color.onSelected,
  },
  neutral: {
    borderColor: vars.color.outlineSubtle,
    backgroundColor: vars.color.surfaceMuted,
    color: vars.color.onSurface,
  },
  danger: {
    backgroundColor: vars.color.dangerContainer,
    color: vars.color.onDangerContainer,
  },
};

export const tones = styleVariants(toneStyles);

// A timed entry keeps its tint and marks its tone with a stripe at the
// start, so it reads apart from the day around it.
const stripes: Record<ChipToneRole, string> = {
  primary: vars.color.primary,
  neutral: vars.color.onSurfaceMuted,
  danger: vars.color.danger,
};

export const timed = styleVariants(stripes, (stripe) => ({
  borderInlineStartWidth: vars.border.width.strong,
  borderInlineStartColor: stripe,
}));

// An all-day entry is filled with its tone and a little rounder, like a
// bar across the day.
const fills: Record<ChipToneRole, StyleRule> = {
  primary: { backgroundColor: vars.color.primary, color: vars.color.onPrimary },
  neutral: {
    borderColor: "transparent",
    backgroundColor: vars.color.onSurfaceMuted,
    color: vars.color.surface,
  },
  danger: { backgroundColor: vars.color.danger, color: vars.color.onDanger },
};

export const allDay = styleVariants(fills, (fill) => [
  fill,
  { borderRadius: vars.radius.m },
]);

export const struck = style({ textDecorationLine: "line-through" });

// Past entries fade: a quiet background with a dashed edge, still
// readable against the day.
export const muted = style({
  borderStyle: "dashed",
  borderColor: vars.color.outline,
  backgroundColor: vars.color.surfaceMuted,
  color: vars.color.onSurfaceMuted,
});
