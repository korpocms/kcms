import { type StyleRule, style, styleVariants } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import type { FileButtonRole } from "./roles/file-button-role.ts";

// The input inside the label is what is focused.
export const base = style({
  fontFamily: vars.font.family.text,
  cursor: "pointer",
  selectors: {
    "&:focus-within": {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: vars.focus.offset,
    },
  },
});

const roleStyles: Record<FileButtonRole, StyleRule> = {
  // Looks like a secondary button.
  secondary: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: vars.space.stack.regular,
    minHeight: vars.size.interaction.regular,
    paddingBlock: vars.space.stack.tight,
    paddingInline: vars.space.element.relaxed,
    border: `${vars.border.width.regular} solid ${vars.color.outlineSubtle}`,
    borderRadius: vars.radius.m,
    backgroundColor: vars.color.surface,
    boxShadow: vars.shadow.s,
    color: vars.color.onSurface,
    fontSize: vars.font.size.label,
    fontWeight: vars.font.weight.label,
    lineHeight: vars.font.lineHeight.label,
    selectors: {
      "&:hover": { backgroundColor: vars.color.surfaceHover },
    },
  },
  // Looks like an inline link and takes the text style around it.
  inline: {
    borderRadius: vars.radius.s,
    color: vars.color.primary,
    textDecoration: "underline",
    textDecorationThickness: vars.border.width.regular,
    selectors: {
      "&:hover": { textDecorationThickness: vars.border.width.strong },
    },
  },
};

export const roles = styleVariants(roleStyles);

export const disabled = style({
  color: vars.color.onDisabled,
  cursor: "not-allowed",
  selectors: {
    [`${roles.secondary}&`]: {
      backgroundColor: vars.color.disabled,
      boxShadow: "none",
    },
    "&:hover": { textDecorationThickness: vars.border.width.regular },
    [`${roles.secondary}&:hover`]: { backgroundColor: vars.color.disabled },
  },
});

export const input = style({
  position: "absolute",
  inlineSize: 1,
  blockSize: 1,
  overflow: "hidden",
  clipPath: "inset(50%)",
  whiteSpace: "nowrap",
});
