import { type StyleRule, style, styleVariants } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import type { NoticeToneRole } from "./roles/notice-tone-role.ts";

export const notice = style({
  display: "flex",
  alignItems: "flex-start",
  gap: vars.space.stack.regular,
  padding: vars.space.element.regular,
  border: `${vars.border.width.regular} solid`,
  // A thicker start edge marks the tone without relying on colour alone
  // being noticed in a thin outline.
  borderInlineStartWidth: vars.border.width.strong,
  borderRadius: vars.radius.m,
  backgroundColor: vars.color.surfaceRaised,
});

const toneStyles: Record<NoticeToneRole, StyleRule> = {
  info: { borderColor: vars.color.primary },
  danger: { borderColor: vars.color.danger },
};

export const tones = styleVariants(toneStyles);
