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
