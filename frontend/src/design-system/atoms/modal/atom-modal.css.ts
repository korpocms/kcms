import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const overlay = style({
  position: "fixed",
  inset: 0,
  zIndex: 1,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: vars.space.element.relaxed,
  backgroundColor: vars.color.scrim,
});

export const modal = style({
  width: "100%",
  maxWidth: vars.size.content.narrow,
  maxHeight: "100%",
  overflowY: "auto",
  borderRadius: vars.radius.l,
  backgroundColor: vars.color.surfaceRaised,
  color: vars.color.onSurface,
});

export const dialog = style({
  padding: vars.space.element.relaxed,
  outline: "none",
});
