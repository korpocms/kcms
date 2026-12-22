import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const field = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.regular,
});

export const options = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.regular,
  paddingBlock: vars.space.stack.tight,
});

// The detail stands at the end of the option's first line.
export const option = style({
  display: "flex",
  alignItems: "baseline",
  justifyContent: "space-between",
  gap: vars.space.element.compact,
});

export const detail = style({
  flexShrink: 0,
  fontVariantNumeric: "tabular-nums",
});
