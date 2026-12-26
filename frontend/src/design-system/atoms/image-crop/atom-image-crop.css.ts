import { createVar, style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

/** The picture's place and width as percentages of the square frame. */
export const pictureX = createVar();
export const pictureY = createVar();
export const pictureWidth = createVar();

// The area around the cut, which shows the rest of the picture.
export const stage = style({
  position: "relative",
  overflow: "hidden",
  inlineSize: "100%",
  aspectRatio: "4 / 3",
  padding: 0,
  border: "none",
  borderRadius: vars.radius.l,
  backgroundColor: vars.color.surfaceMuted,
  cursor: "grab",
  outline: "none",
  // A drag or pinch moves the picture, not the page.
  touchAction: "none",
  userSelect: "none",
  selectors: {
    "&:active": { cursor: "grabbing" },
    "&:focus-visible": {
      outline: `${vars.focus.width} solid ${vars.color.focusRing}`,
      outlineOffset: vars.focus.offset,
    },
  },
});

// The square the cut shows, in the middle of the area.
export const cut = style({
  position: "absolute",
  insetBlock: "8%",
  insetInlineStart: "50%",
  aspectRatio: "1",
  transform: "translateX(-50%)",
  pointerEvents: "none",
});

const placed = {
  position: "absolute",
  insetInlineStart: pictureX,
  insetBlockStart: pictureY,
  inlineSize: pictureWidth,
  maxInlineSize: "none",
  blockSize: "auto",
} as const;

// The picture outside the cut, grey and shaded so the cut stands out.
export const rest = style({
  ...placed,
  filter: "grayscale(1)",
});

// Reaches past the area's edges wherever the cut sits.
export const shade = style({
  position: "absolute",
  inset: "-100%",
  backgroundColor: vars.color.scrim,
});

export const clear = style({
  position: "absolute",
  inset: 0,
  overflow: "hidden",
  borderRadius: vars.radius.m,
  // A thin light edge marks the cut on dark and light photos.
  boxShadow: `0 0 0 ${vars.border.width.regular} ${vars.color.onScrim}`,
});

export const picture = style(placed);
