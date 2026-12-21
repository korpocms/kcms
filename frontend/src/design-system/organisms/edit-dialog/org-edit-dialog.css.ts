import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const fieldList = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.element.relaxed,
});
