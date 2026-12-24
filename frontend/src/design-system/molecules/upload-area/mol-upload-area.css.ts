import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// The zone frames the content it takes files for, such as a list, so a
// file can be dropped anywhere on it.
export const zone = style({
  margin: 0,
  padding: 0,
  border: "none",
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.regular,
  minWidth: 0,
  borderRadius: vars.radius.m,
  outline: `${vars.border.width.strong} dashed transparent`,
  outlineOffset: vars.space.element.compact,
});

// While files are dragged over it, the zone shows a dashed edge in the
// primary colour; the prompt changes as well, so it is not told by colour
// alone.
export const dragOver = style({
  outlineColor: vars.color.primary,
  backgroundColor: vars.color.selected,
});

// The prompt sits at the start, the actions at the end; both wrap below
// each other on narrow screens.
export const bar = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "space-between",
  gap: vars.space.stack.regular,
});

export const prompt = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: vars.space.element.compact,
  minWidth: 0,
});

// The part of the line about dragging, which a phone cannot do; its items
// sit in the line as if it were not there.
export const dragOnly = style({
  display: "contents",
  "@media": {
    "(hover: none) and (pointer: coarse)": { display: "none" },
  },
});

export const actions = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: vars.space.stack.regular,
});

export const content = style({
  minWidth: 0,
});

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
