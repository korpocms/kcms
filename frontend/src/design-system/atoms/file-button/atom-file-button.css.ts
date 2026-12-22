import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// Looks like a secondary button; the input inside it is what is focused.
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
  cursor: "pointer",
  selectors: {
    "&:hover": { backgroundColor: vars.color.surfaceHover },
    "&:focus-within": {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: vars.focus.offset,
    },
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
