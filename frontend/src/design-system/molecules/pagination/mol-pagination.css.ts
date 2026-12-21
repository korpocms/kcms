import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// The summary leads into the buttons at the end, where the eye leaves a
// list after its last row.
export const pagination = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "flex-end",
  gap: vars.space.stack.regular,
  // The group is a fieldset, which has an edge and spacing of its own.
  minInlineSize: 0,
  margin: 0,
  padding: 0,
  border: 0,
});
