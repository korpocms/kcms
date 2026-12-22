import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const panel = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.regular,
});

export const years = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: vars.space.stack.regular,
});

export const months = style({
  display: "grid",
  gridTemplateColumns: "repeat(3, 1fr)",
  gap: vars.space.stack.tight,
});
