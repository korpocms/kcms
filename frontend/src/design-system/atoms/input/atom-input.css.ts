import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import { touchFieldText } from "../../tokens/field-text.ts";

export const input = style({
  width: "100%",
  minHeight: vars.size.interaction.regular,
  margin: 0,
  paddingBlock: vars.space.stack.tight,
  paddingInline: vars.space.element.regular,
  border: `${vars.border.width.regular} solid ${vars.color.outline}`,
  borderRadius: vars.radius.m,
  boxShadow: vars.shadow.s,
  backgroundColor: vars.color.surface,
  color: vars.color.onSurface,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.body,
  fontWeight: vars.font.weight.body,
  lineHeight: vars.font.lineHeight.body,
  outline: "none",
  transition: `border-color ${vars.motion.duration.short} ${vars.motion.easing.standard}`,
  selectors: {
    "&::placeholder": { color: vars.color.onSurfaceMuted },
    "&[data-hovered]": { borderColor: vars.color.onSurfaceMuted },
    "&[data-invalid]": { borderColor: vars.color.danger },
    "&[data-focused]": {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: vars.focus.offset,
    },
    "&[data-disabled]": {
      backgroundColor: vars.color.disabled,
      color: vars.color.onDisabled,
      cursor: "not-allowed",
    },
  },
  "@media": {
    ...touchFieldText,
    "(prefers-reduced-motion: reduce)": { transition: "none" },
  },
});
