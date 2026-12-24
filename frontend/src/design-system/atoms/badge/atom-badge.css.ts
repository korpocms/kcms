import { type StyleRule, style, styleVariants } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import type { BadgeToneRole } from "./roles/badge-tone-role.ts";

export const badge = style({
  display: "inline-flex",
  alignItems: "center",
  paddingInline: vars.space.element.compact,
  // A transparent border keeps the shape visible in forced colours modes
  // and gives every tone the same height as the bordered neutral one.
  border: `${vars.border.width.regular} solid transparent`,
  borderRadius: vars.radius.full,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.eyebrow,
  fontWeight: vars.font.weight.label,
  lineHeight: vars.font.lineHeight.label,
  whiteSpace: "nowrap",
  gap: vars.space.stack.tight,
});

// The small icon size, in the colour of the text.
export const icon = style({
  flexShrink: 0,
  inlineSize: vars.size.icon.s,
  blockSize: vars.size.icon.s,
});

// Neutral keeps an edge, so it stays visible on a hovered table row,
// which has the same grey as a filled badge would.
const toneStyles: Record<BadgeToneRole, StyleRule> = {
  neutral: {
    borderColor: vars.color.outlineSubtle,
    backgroundColor: vars.color.surfaceMuted,
    color: vars.color.onSurface,
  },
  primary: {
    backgroundColor: vars.color.selected,
    color: vars.color.onSelected,
  },
  success: {
    backgroundColor: vars.color.successContainer,
    color: vars.color.onSuccessContainer,
  },
  warning: {
    backgroundColor: vars.color.warningContainer,
    color: vars.color.onWarningContainer,
  },
  danger: {
    backgroundColor: vars.color.dangerContainer,
    color: vars.color.onDangerContainer,
  },
};

export const tones = styleVariants(toneStyles);
