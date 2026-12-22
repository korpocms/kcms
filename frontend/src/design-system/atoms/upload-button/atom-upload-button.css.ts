import { type StyleRule, style, styleVariants } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import type { UploadButtonRole } from "./roles/upload-button-role.ts";

// Looks like a button; the input inside it is what is focused.
export const button = style({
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
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.label,
  fontWeight: vars.font.weight.label,
  lineHeight: vars.font.lineHeight.label,
  whiteSpace: "nowrap",
  cursor: "pointer",
  selectors: {
    "&:hover": { backgroundColor: vars.color.surfaceHover },
    "&:focus-within": {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: vars.focus.offset,
    },
  },
});

// Only the primary button is purple, as with the buttons; a transparent
// border keeps its outline visible in forced colours modes.
const roleStyles: Record<UploadButtonRole, StyleRule> = {
  primary: {
    borderColor: "transparent",
    backgroundColor: vars.color.primary,
    color: vars.color.onPrimary,
    selectors: {
      "&:hover": { backgroundColor: vars.color.primaryHover },
    },
  },
  secondary: {},
};

export const roles = styleVariants(roleStyles);

// A disabled button keeps its place but neither reacts nor stands out.
export const disabled = style({
  borderColor: "transparent",
  backgroundColor: vars.color.disabled,
  boxShadow: "none",
  color: vars.color.onDisabled,
  cursor: "not-allowed",
  selectors: {
    "&:hover": { backgroundColor: vars.color.disabled },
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
