import { type StyleRule, styleVariants, style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import type { FieldButtonAppearanceRole } from "./roles/field-button-appearance-role.ts";

const base: StyleRule = {
  display: "flex",
  alignItems: "center",
  margin: 0,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.body,
  fontWeight: vars.font.weight.body,
  lineHeight: vars.font.lineHeight.body,
  textAlign: "start",
  outline: "none",
  transition: `border-color ${vars.motion.duration.short} ${vars.motion.easing.standard}, background-color ${vars.motion.duration.short} ${vars.motion.easing.standard}`,
  "@media": {
    "(prefers-reduced-motion: reduce)": { transition: "none" },
  },
};

const focusRing = {
  outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
  outlineOffset: vars.focus.offset,
};

// The frame of an input field, so the button reads as the place to type;
// pressing it opens where the typing happens.
export const appearances = styleVariants<
  Record<FieldButtonAppearanceRole, StyleRule>
>({
  field: {
    ...base,
    gap: vars.space.stack.regular,
    width: "100%",
    minHeight: vars.size.interaction.regular,
    paddingInline: vars.space.element.compact,
    border: `${vars.border.width.regular} solid ${vars.color.outline}`,
    borderRadius: vars.radius.m,
    boxShadow: vars.shadow.s,
    backgroundColor: vars.color.surface,
    color: vars.color.onSurfaceMuted,
    cursor: "text",
    selectors: {
      "&:hover": { borderColor: vars.color.onSurfaceMuted },
      "&:focus-visible": focusRing,
    },
  },
  // As large as the menu button of the top bar beside it.
  icon: {
    ...base,
    flexShrink: 0,
    justifyContent: "center",
    width: vars.size.interaction.touch,
    height: vars.size.interaction.touch,
    // A transparent border keeps the edge visible in forced colours modes.
    border: `${vars.border.width.regular} solid transparent`,
    borderRadius: vars.radius.m,
    backgroundColor: "transparent",
    color: vars.color.onSurface,
    cursor: "pointer",
    selectors: {
      "&:hover, &:active": {
        backgroundColor: vars.color.surfaceHover,
      },
      "&:focus-visible": focusRing,
    },
  },
});

export const icons = styleVariants<
  Record<FieldButtonAppearanceRole, StyleRule>
>({
  field: {
    flexShrink: 0,
    width: vars.size.icon.s,
    height: vars.size.icon.s,
  },
  icon: { width: vars.size.icon.l, height: vars.size.icon.l },
});

export const label = style({
  flex: 1,
  minWidth: 0,
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
});

export const end = style({
  display: "flex",
  flexShrink: 0,
  alignItems: "center",
});
