import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const titleMessage = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.regular,
});
