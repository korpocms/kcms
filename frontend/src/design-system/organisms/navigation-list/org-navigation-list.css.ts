import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// Each entry takes a row of its own and spans it, in the sidebar as in
// the menu of a phone.
export const list = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
  margin: 0,
  padding: 0,
  listStyle: "none",
});

export const item = style({
  display: "flex",
  flexDirection: "column",
  whiteSpace: "nowrap",
});
