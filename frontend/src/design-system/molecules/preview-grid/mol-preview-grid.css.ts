import { globalStyle, style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// Small square tiles, as many as fit in a row, so a panel shows many.
export const grid = style({
  display: "grid",
  gridTemplateColumns: `repeat(auto-fill, minmax(calc(${vars.size.interaction.touch} * 2.5), 1fr))`,
  gap: vars.space.element.compact,
  margin: 0,
  padding: 0,
  listStyle: "none",
});

export const tile = style({
  position: "relative",
  aspectRatio: "1",
  overflow: "hidden",
  borderRadius: vars.radius.m,
  backgroundColor: vars.color.surfaceMuted,
});

globalStyle(`${tile} > img`, {
  width: "100%",
  height: "100%",
});

// The × sits in the corner of its picture.
export const remove = style({
  position: "absolute",
  insetBlockStart: vars.space.element.compact,
  insetInlineEnd: vars.space.element.compact,
});
