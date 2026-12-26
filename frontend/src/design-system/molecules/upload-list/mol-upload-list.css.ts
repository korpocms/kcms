import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const uploads = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.element.regular,
  margin: 0,
  padding: 0,
  listStyle: "none",
});

// A finished upload's name and its text share a line; the name gives way
// when the line is short.
export const upload = style({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)",
  alignItems: "center",
  gap: vars.space.element.regular,
});

export const status = style({
  display: "flex",
  alignItems: "center",
  gap: vars.space.element.compact,
  minWidth: 0,
});

export const progress = style({
  width: "100%",
  height: vars.space.element.compact,
  appearance: "none",
  border: "none",
  borderRadius: vars.radius.full,
  overflow: "hidden",
  backgroundColor: vars.color.surfaceMuted,
  color: vars.color.primary,
  selectors: {
    "&::-webkit-progress-bar": {
      backgroundColor: vars.color.surfaceMuted,
    },
    "&::-webkit-progress-value": {
      backgroundColor: vars.color.primary,
    },
    "&::-moz-progress-bar": {
      backgroundColor: vars.color.primary,
    },
  },
});
