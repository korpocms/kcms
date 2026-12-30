import { style, styleVariants } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

const tile = {
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0,
  borderRadius: vars.radius.m,
} as const;

// The texts take the block's colour, the pair that meets contrast.
export const dateBlock = style({
  ...tile,
  backgroundColor: vars.color.primary,
  color: vars.color.onPrimary,
});

export const glyphTile = style({
  ...tile,
  backgroundColor: vars.color.selected,
  color: vars.color.onSelected,
});

// The band brings its own height and outline.
export const bandBlock = style({
  display: "flex",
  flexShrink: 0,
});

// A square that grows in height only if a large text size needs it.
export const sizes = styleVariants({
  page: {
    inlineSize: vars.size.avatar,
    minBlockSize: vars.size.avatar,
  },
  panel: {
    inlineSize: vars.size.interaction.touch,
    minBlockSize: vars.size.interaction.touch,
  },
});
