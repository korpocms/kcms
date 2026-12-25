import { createVar, style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

/** The picture's place and width as percentages of the square frame. */
export const pictureX = createVar();
export const pictureY = createVar();
export const pictureWidth = createVar();

// The square the cut shows; the picture moves and scales behind it.
export const stage = style({
  position: "relative",
  overflow: "hidden",
  inlineSize: `min(100%, ${vars.size.content.narrow})`,
  aspectRatio: "1",
  marginInline: "auto",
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
    // A thin light edge marks the cut on dark and light photos.
    "&::after": {
      content: '""',
      position: "absolute",
      inset: 0,
      borderRadius: "inherit",
      boxShadow: `inset 0 0 0 ${vars.border.width.regular} ${vars.color.onScrim}`,
      pointerEvents: "none",
    },
  },
});

export const picture = style({
  position: "absolute",
  insetInlineStart: pictureX,
  insetBlockStart: pictureY,
  inlineSize: pictureWidth,
  maxInlineSize: "none",
  blockSize: "auto",
  pointerEvents: "none",
});
