import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const select = style({
  width: "100%",
  minHeight: vars.size.interaction.regular,
  margin: 0,
  paddingBlock: vars.space.element.compact,
  paddingInline: vars.space.element.regular,
  border: `${vars.border.width.regular} solid ${vars.color.outline}`,
  borderRadius: vars.radius.m,
  backgroundColor: vars.color.surface,
  color: vars.color.onSurface,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.body,
  fontWeight: vars.font.weight.body,
  lineHeight: vars.font.lineHeight.body,
  selectors: {
    "&:hover": { borderColor: vars.color.onSurfaceMuted },
    "&:focus-visible": {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: vars.focus.offset,
    },
  },
});

export const field = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
});

export const labelText = style({
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.label,
  fontWeight: vars.font.weight.label,
  lineHeight: vars.font.lineHeight.label,
  color: vars.color.onSurface,
});
