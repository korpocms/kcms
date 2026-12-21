import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const form = style({
  display: "flex",
  flexDirection: "column",
  alignItems: "stretch",
  gap: vars.space.element.relaxed,
  width: "100%",
  maxWidth: vars.size.content.narrow,
  marginInline: "auto",
});

export const heading = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.regular,
});

export const fields = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.element.relaxed,
});
