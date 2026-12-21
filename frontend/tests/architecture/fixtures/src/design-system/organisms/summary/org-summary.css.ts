import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import * as contract from "../../tokens/contract.css.ts";

// Allowed: space inside and between components.
export const summary = style({
  padding: vars.space.element.regular,
  gap: vars.space.stack.regular,
});

// Forbidden: the screen gutter by any access path, even a computed key.
const { screen } = vars.space;
const space = vars.space;

export const gutter = style({
  paddingInline: vars.space.screen.regular,
  paddingBlock: contract.vars["space"]["screen"].compact,
  marginInline: screen.compact,
  marginBlock: space.screen.regular,
});

export function spacing(group: "element" | "stack"): string {
  return vars.space[group].regular;
}
