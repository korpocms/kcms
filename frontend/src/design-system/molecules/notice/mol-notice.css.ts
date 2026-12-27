import { type StyleRule, style, styleVariants } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import type { NoticeToneRole } from "./roles/notice-tone-role.ts";

// The tone shows in the icon and, for errors, in a tinted background; the
// glyph differs per tone, so it is never told by colour alone.
export const notice = style({
  display: "flex",
  alignItems: "flex-start",
  gap: vars.space.element.regular,
  paddingBlock: vars.space.element.regular,
  paddingInline: vars.space.element.relaxed,
  border: `${vars.border.width.regular} solid`,
  borderRadius: vars.radius.m,
});

const toneStyles: Record<NoticeToneRole, StyleRule> = {
  // Quietly filled rather than framed, so it does not read as a card on
  // the page card.
  info: {
    borderColor: vars.color.surfaceMuted,
    backgroundColor: vars.color.surfaceMuted,
  },
  danger: {
    borderColor: vars.color.dangerContainer,
    backgroundColor: vars.color.dangerContainer,
  },
};

export const tones = styleVariants(toneStyles);
