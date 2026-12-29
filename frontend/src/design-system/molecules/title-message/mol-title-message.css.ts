import { globalStyle, style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const titleMessage = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
});

export const titleLine = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: vars.space.element.compact,
});

export const header = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "flex-start",
  justifyContent: "space-between",
  gap: vars.space.element.regular,
});

export const centered = style({
  justifyContent: "center",
  textAlign: "center",
});

globalStyle(`${centered} ${titleLine}`, { justifyContent: "center" });
