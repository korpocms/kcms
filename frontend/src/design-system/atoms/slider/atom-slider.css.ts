import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const slider = style({
  display: "flex",
  alignItems: "center",
  gap: vars.space.element.regular,
  inlineSize: "100%",
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.label,
  fontWeight: vars.font.weight.label,
  lineHeight: vars.font.lineHeight.label,
  color: vars.color.onSurface,
});

// Tall enough to grab with a finger; the visible line sits in its middle.
export const track = style({
  position: "relative",
  flex: 1,
  blockSize: vars.size.interaction.compact,
  cursor: "pointer",
  selectors: {
    "&::before": {
      content: '""',
      position: "absolute",
      insetInline: 0,
      insetBlockStart: "50%",
      blockSize: vars.border.width.strong,
      transform: "translateY(-50%)",
      borderRadius: vars.radius.full,
      backgroundColor: vars.color.outline,
    },
  },
});

export const thumb = style({
  insetBlockStart: "50%",
  inlineSize: vars.size.icon.m,
  blockSize: vars.size.icon.m,
  borderRadius: vars.radius.full,
  backgroundColor: vars.color.primary,
  border: `${vars.border.width.strong} solid ${vars.color.surface}`,
  boxShadow: vars.shadow.s,
  selectors: {
    "&[data-dragging]": { backgroundColor: vars.color.primaryHover },
    "&[data-focus-visible]": {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: vars.focus.offset,
    },
  },
});
