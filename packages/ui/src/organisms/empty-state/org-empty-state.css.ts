import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const emptyState = style({
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: vars.space.element.relaxed,
  maxWidth: vars.size.content.narrow,
  marginInline: "auto",
  textAlign: "center",
});
