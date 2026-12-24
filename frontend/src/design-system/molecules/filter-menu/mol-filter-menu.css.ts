import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const panel = style({
  display: "flex",
  flexDirection: "column",
  alignItems: "flex-start",
  gap: vars.space.stack.loose,
});

export const sections = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.loose,
  alignSelf: "stretch",
});
