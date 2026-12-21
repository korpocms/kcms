import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const form = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.element.relaxed,
});

export const fieldList = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.element.relaxed,
});

export const actions = style({
  display: "flex",
  justifyContent: "flex-end",
  flexWrap: "wrap",
  gap: vars.space.element.regular,
});
