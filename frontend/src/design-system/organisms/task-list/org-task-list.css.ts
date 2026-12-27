import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const list = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
  margin: 0,
  padding: 0,
  listStyle: "none",
});

// Positioned, so the link or button stretches its click target over the
// whole row.
export const item = style({
  position: "relative",
  display: "flex",
  alignItems: "center",
  gap: vars.space.element.regular,
  minHeight: vars.size.interaction.touch,
  paddingInline: vars.space.element.regular,
  paddingBlock: vars.space.stack.tight,
  borderRadius: vars.radius.m,
  backgroundColor: vars.color.surfaceMuted,
  selectors: {
    "&:hover": { backgroundColor: vars.color.surfaceHover },
  },
});

// A row with a button of its own groups it under the row's name, without
// the frame and the width a fieldset brings.
export const group = style({
  minInlineSize: 0,
  margin: 0,
  border: "none",
});

export const texts = style({
  display: "flex",
  flexDirection: "column",
  flex: 1,
  minWidth: 0,
});
