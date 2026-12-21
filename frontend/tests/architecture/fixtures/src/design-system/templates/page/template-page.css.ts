import { style } from "@vanilla-extract/css";
import { vars as tokens } from "../../tokens/contract.css.ts";

// Allowed: the screen gutter and the stack spacing.
export const page = style({
  padding: tokens.space.screen.regular,
  gap: tokens.space.stack.regular,
});

// Forbidden: the space inside components.
const { element: inside } = tokens.space;

export const content = style({
  padding: tokens.space.element.regular,
  margin: inside.compact,
});
