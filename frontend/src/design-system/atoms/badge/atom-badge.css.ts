import { type StyleRule, style, styleVariants } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import type { BadgeToneRole } from "./roles/badge-tone-role.ts";

export const badge = style({
  display: "inline-flex",
  alignItems: "center",
  paddingBlock: vars.space.stack.tight,
  paddingInline: vars.space.element.compact,
  // A transparent border keeps the shape visible in forced colours modes
  // and gives every tone the same height as the bordered neutral one.
  border: `${vars.border.width.regular} solid transparent`,
  borderRadius: vars.radius.full,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.bodySmall,
  fontWeight: vars.font.weight.eyebrow,
  lineHeight: vars.font.lineHeight.bodySmall,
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

// Filled with the tone's own colour, to stand out on a picture or beside
// soft badges.
const strongToneStyles: Record<BadgeToneRole, StyleRule> = {
  neutral: {
    backgroundColor: vars.color.onSurface,
    color: vars.color.surface,
  },
  primary: {
    backgroundColor: vars.color.primary,
    color: vars.color.onPrimary,
  },
  success: {
    backgroundColor: vars.color.success,
    color: vars.color.onSuccess,
  },
  warning: {
    backgroundColor: vars.color.warning,
    color: vars.color.onWarning,
  },
  danger: {
    backgroundColor: vars.color.danger,
    color: vars.color.onDanger,
  },
};

export const strongTones = styleVariants(strongToneStyles);
