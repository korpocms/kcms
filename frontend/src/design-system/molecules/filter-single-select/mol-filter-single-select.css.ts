import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const section = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
});

export const options = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
});
