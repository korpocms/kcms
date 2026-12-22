import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const field = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.regular,
});

export const row = style({
  display: "flex",
  alignItems: "center",
  gap: vars.space.element.regular,
});

export const value = style({
  flex: 1,
  minWidth: 0,
});
