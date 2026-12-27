import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// The back button of a navigation bar, in the colour of actions.
export const button = style({
  display: "inline-flex",
  alignItems: "center",
  gap: vars.space.element.compact,
  minHeight: vars.size.interaction.compact,
  padding: 0,
  border: "none",
  borderRadius: vars.radius.s,
  backgroundColor: "transparent",
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.label,
  fontWeight: vars.font.weight.label,
  lineHeight: vars.font.lineHeight.label,
  color: vars.color.primary,
  cursor: "pointer",
  outline: "none",
  selectors: {
    "&[data-hovered]": { color: vars.color.primaryHover },
    "&[data-focus-visible]": {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: vars.focus.offset,
    },
  },
});

export const chevron = style({
  flexShrink: 0,
  width: vars.size.icon.s,
  height: vars.size.icon.s,
});
