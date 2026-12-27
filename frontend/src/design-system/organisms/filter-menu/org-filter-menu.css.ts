import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// The note sits close above the options it explains.
export const noted = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
});

// The two date fields share a row while it holds them, else they stack.
export const dateFields = style({
  display: "flex",
  flexWrap: "wrap",
  gap: vars.space.stack.regular,
});
