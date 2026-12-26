import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// Tinted like a filter tag, since choosing one makes the part a filter.
export const button = style({
  minHeight: vars.size.icon.l,
  margin: 0,
  paddingInline: vars.space.stack.regular,
  border: `${vars.border.width.regular} solid transparent`,
  borderRadius: vars.radius.s,
  backgroundColor: vars.color.selected,
  color: vars.color.onSelected,
  font: "inherit",
  fontWeight: vars.font.weight.label,
  cursor: "pointer",
  outline: "none",
  selectors: {
    "&[data-hovered], &[data-pressed]": {
      backgroundColor: vars.color.selectedHover,
    },
    "&[data-focus-visible]": {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: vars.focus.offset,
    },
  },
});
