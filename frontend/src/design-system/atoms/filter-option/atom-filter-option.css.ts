import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const option = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: vars.space.element.compact,
  minHeight: vars.size.interaction.compact,
  paddingInline: vars.space.stack.tight,
  borderRadius: vars.radius.s,
  selectors: {
    "&:hover": { backgroundColor: vars.color.surfaceHover },
  },
});

// Hidden until the row is hovered or focused, so the list stays calm;
// the button keeps its place, so the row does not jump.
export const only = style({
  flexShrink: 0,
  minHeight: vars.size.interaction.compact,
  paddingInline: vars.space.element.compact,
  border: `${vars.border.width.regular} solid ${vars.color.primary}`,
  borderRadius: vars.radius.s,
  backgroundColor: vars.color.surface,
  color: vars.color.primary,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.label,
  fontWeight: vars.font.weight.label,
  lineHeight: vars.font.lineHeight.label,
  cursor: "pointer",
  outline: "none",
  opacity: 0,
  selectors: {
    [`${option}:hover &, ${option}:focus-within &`]: { opacity: 1 },
    "&[data-focus-visible]": {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: vars.focus.offset,
    },
  },
  "@media": {
    "(hover: none)": { opacity: 1 },
  },
});
