import { type StyleRule, style, styleVariants } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import type { UploadButtonRole } from "./roles/upload-button-role.ts";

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

// Looks like a secondary button.
const buttonStyle: StyleRule = {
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
  whiteSpace: "nowrap",
  selectors: {
    "&:hover": { backgroundColor: vars.color.surfaceHover },
  },
};

// Only the primary button has the primary colour, as with the buttons; a
// transparent border keeps its outline visible in forced colours modes.
const roleStyles: Record<UploadButtonRole, StyleRule> = {
  primary: {
    ...buttonStyle,
    borderColor: "transparent",
    backgroundColor: vars.color.primary,
    color: vars.color.onPrimary,
    selectors: {
      "&:hover": { backgroundColor: vars.color.primaryHover },
    },
  },
  secondary: buttonStyle,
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

// A disabled button keeps its place but neither reacts nor stands out.
export const disabled = style({
  color: vars.color.onDisabled,
  cursor: "not-allowed",
  selectors: {
    [`${roles.primary}&`]: {
      borderColor: "transparent",
      backgroundColor: vars.color.disabled,
      boxShadow: "none",
    },
    [`${roles.secondary}&`]: {
      backgroundColor: vars.color.disabled,
      boxShadow: "none",
    },
    "&:hover": { textDecorationThickness: vars.border.width.regular },
    [`${roles.primary}&:hover`]: { backgroundColor: vars.color.disabled },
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
