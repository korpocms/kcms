import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const frame = style({
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: vars.space.stack.regular,
});

// As wide as the square above it.
export const zoom = style({
  display: "flex",
  alignItems: "center",
  gap: vars.space.element.compact,
  inlineSize: `min(100%, ${vars.size.content.narrow})`,
});
