import { type StyleRule, style, styleVariants } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import type { ChipToneRole } from "./roles/chip-tone-role.ts";

export const chip = style({
  display: "block",
  minWidth: 0,
  overflow: "hidden",
  paddingInline: vars.space.element.compact,
  border: `${vars.border.width.regular} solid transparent`,
  borderRadius: vars.radius.s,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.eyebrow,
  fontWeight: vars.font.weight.label,
  lineHeight: vars.font.lineHeight.label,
  textDecoration: "none",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
  outline: "none",
  selectors: {
    "&[data-focus-visible]": {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: vars.focus.offset,
    },
    "&[data-hovered]": { borderColor: vars.color.outline },
  },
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

export const struck = style({ textDecorationLine: "line-through" });

// Past entries keep their tone only as a dashed edge.
export const muted = style({
  borderStyle: "dashed",
  borderColor: vars.color.outline,
  backgroundColor: "transparent",
  color: vars.color.onSurfaceMuted,
});
