import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// A profile reads top to bottom like a card stack; it stays as narrow as
// a form, so label and value of a section stay close together.
export const page = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.screen.regular,
  maxWidth: vars.size.content.regular,
});

export const sections = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.loose,
  minWidth: 0,
});

// The back button sits above the header, at the start of the column.
export const back = style({
  display: "flex",
});
