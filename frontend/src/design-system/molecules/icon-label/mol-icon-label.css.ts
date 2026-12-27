import { style, styleVariants } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// The icon sits before the label on the same line, such as in a table
// cell that keeps its content on one line.
export const iconLabel = style({
  display: "inline-flex",
  alignItems: "center",
  gap: vars.space.element.regular,
  minWidth: 0,
  verticalAlign: "middle",
});

// A label with a detail under it: two lines beside the icon.
export const lines = style({
  display: "flex",
  flexDirection: "column",
  minWidth: 0,
});

// A highlighted label takes the body text style that a plain label gets
// from its text atom.
export const highlightedLabel = style({
  fontFamily: vars.font.family.text,
  fontSize: vars.font.size.body,
  fontWeight: vars.font.weight.body,
  lineHeight: vars.font.lineHeight.body,
  color: vars.color.onSurface,
});

const tile = style({
  display: "flex",
  flex: "none",
  alignItems: "center",
  justifyContent: "center",
  inlineSize: vars.size.tile,
  blockSize: vars.size.tile,
  borderRadius: vars.radius.m,
});

export const tiles = styleVariants({
  accent: [
    tile,
    { backgroundColor: vars.color.selected, color: vars.color.onSelected },
  ],
  quiet: [
    tile,
    {
      backgroundColor: vars.color.surfaceMuted,
      color: vars.color.onSurfaceMuted,
    },
  ],
});
