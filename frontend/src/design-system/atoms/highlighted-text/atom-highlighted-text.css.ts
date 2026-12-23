import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const text = style({
  overflowWrap: "anywhere",
});

// The weight is the signal that does not rely on colour; the tint of the
// selection colours makes the part easy to find at a glance. The tint
// wraps the part on both edges without moving the text around it.
export const highlight = style({
  borderRadius: vars.radius.s,
  backgroundColor: vars.color.selected,
  boxShadow: `0 0 0 ${vars.border.width.strong} ${vars.color.selected}`,
  color: vars.color.onSelected,
  fontWeight: vars.font.weight.title,
  boxDecorationBreak: "clone",
  WebkitBoxDecorationBreak: "clone",
});
