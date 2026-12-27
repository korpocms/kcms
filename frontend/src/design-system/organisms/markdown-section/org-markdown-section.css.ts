import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// Flat like the data section: no frame on the page or record panel card.
export const section = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.regular,
});

export const header = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  flexWrap: "wrap",
  gap: vars.space.element.compact,
});
