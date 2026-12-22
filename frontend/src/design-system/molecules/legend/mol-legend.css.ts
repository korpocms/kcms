import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const legend = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: vars.space.stack.regular,
});

export const entries = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: vars.space.stack.tight,
  margin: 0,
  padding: 0,
  listStyle: "none",
});
