import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const option = style({
  display: "flex",
  flexDirection: "column",
  alignItems: "flex-start",
  width: "100%",
  minHeight: vars.size.interaction.regular,
  paddingBlock: vars.space.element.compact,
  paddingInline: vars.space.element.regular,
  border: `${vars.border.width.regular} solid ${vars.color.surface}`,
  borderRadius: vars.radius.m,
  backgroundColor: vars.color.surface,
  color: vars.color.onSurface,
  fontFamily: vars.font.family.text,
  textAlign: "start",
  cursor: "pointer",
  selectors: {
    "&:hover": { backgroundColor: vars.color.surfaceHover },
    "&:focus-visible": {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: vars.focus.offset,
    },
  },
});

export const selected = style({
  borderColor: vars.color.outline,
  backgroundColor: vars.color.primaryContainer,
  color: vars.color.onPrimaryContainer,
  selectors: {
    "&:hover": { backgroundColor: vars.color.primaryContainerHover },
  },
});

export const label = style({
  fontSize: vars.font.size.body,
  fontWeight: vars.font.weight.body,
  lineHeight: vars.font.lineHeight.body,
});

export const detail = style({
  fontSize: vars.font.size.bodySmall,
  fontWeight: vars.font.weight.bodySmall,
  lineHeight: vars.font.lineHeight.bodySmall,
});
