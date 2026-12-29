import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import { touchFieldText } from "../../tokens/field-text.ts";

export const group = style({
  display: "flex",
  alignItems: "center",
  width: "100%",
  minHeight: vars.size.interaction.regular,
  paddingInlineStart: vars.space.element.regular,
  paddingInlineEnd: vars.space.stack.tight,
  border: `${vars.border.width.regular} solid ${vars.color.outline}`,
  borderRadius: vars.radius.m,
  boxShadow: vars.shadow.s,
  backgroundColor: vars.color.surface,
  color: vars.color.onSurface,
  transition: `border-color ${vars.motion.duration.short} ${vars.motion.easing.standard}`,
  selectors: {
    "&[data-hovered]": { borderColor: vars.color.onSurfaceMuted },
    "&[data-invalid]": { borderColor: vars.color.danger },
    "&[data-focus-within]": {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: vars.focus.offset,
    },
    "&[data-disabled]": {
      backgroundColor: vars.color.disabled,
      color: vars.color.onDisabled,
    },
  },
  "@media": {
    "(prefers-reduced-motion: reduce)": { transition: "none" },
  },
});

export const input = style({
  display: "flex",
  flex: 1,
  paddingBlock: vars.space.stack.tight,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.body,
  fontWeight: vars.font.weight.body,
  lineHeight: vars.font.lineHeight.body,
  fontVariantNumeric: "tabular-nums",
  "@media": touchFieldText,
});

export const segment = style({
  // Keeps the space of literals such as ", " between date and time in the flex row.
  whiteSpace: "pre",
  borderRadius: vars.radius.s,
  outline: "none",
  selectors: {
    "&[data-placeholder]": { color: vars.color.onSurfaceMuted },
    "&[data-focused]": {
      backgroundColor: vars.color.selected,
      color: vars.color.onSelected,
    },
  },
});

export const button = style({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: vars.size.interaction.compact,
  height: vars.size.interaction.compact,
  padding: 0,
  border: "none",
  borderRadius: vars.radius.s,
  backgroundColor: "transparent",
  color: vars.color.onSurfaceMuted,
  cursor: "pointer",
  outline: "none",
  selectors: {
    "&[data-hovered], &[data-pressed]": {
      backgroundColor: vars.color.surfaceHover,
      color: vars.color.onSurface,
    },
    "&[data-focus-visible]": {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
    },
  },
});

export const icon = style({
  display: "block",
  width: vars.size.icon.s,
  height: vars.size.icon.s,
});
