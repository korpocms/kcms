import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const page = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  minHeight: vars.size.page.minHeight,
  padding: vars.space.screen.regular,
});
