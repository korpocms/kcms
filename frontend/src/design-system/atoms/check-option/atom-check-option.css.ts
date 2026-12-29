import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// A row of a menu: the label at the start, the tick at the end.
export const option = style({
  // Holds the hidden input, which otherwise makes the document scroll.
  position: "relative",
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: vars.space.element.regular,
  minHeight: vars.size.interaction.regular,
  paddingInline: vars.space.element.compact,
  borderRadius: vars.radius.s,
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.body,
  fontWeight: vars.font.weight.body,
  lineHeight: vars.font.lineHeight.body,
  color: vars.color.onSurface,
  cursor: "pointer",
  outline: "none",
  selectors: {
    "&[data-hovered]": { backgroundColor: vars.color.surfaceHover },
    "&[data-focus-visible]": {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: `calc(-1 * ${vars.focus.width})`,
    },
  },
});

export const mark = style({
  flexShrink: 0,
  width: vars.size.icon.m,
  height: vars.size.icon.m,
  color: vars.color.primary,
});
