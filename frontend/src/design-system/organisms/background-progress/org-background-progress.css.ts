import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// The card sits in a corner over every page, out of the way of the
// content, and stays narrow on a wide screen.
export const corner = style({
  position: "fixed",
  insetBlockEnd: vars.space.element.spacious,
  insetInlineEnd: vars.space.element.relaxed,
  zIndex: 1,
  width: `min(calc(100% - 2 * ${vars.space.element.relaxed}), calc(${vars.size.content.narrow} / 1.5))`,
});

export const body = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.regular,
});
