import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const panel = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.loose,
});

export const sheetActions = style({
  display: "flex",
  justifyContent: "space-between",
  gap: vars.space.stack.regular,
});
