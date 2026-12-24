import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// The picture takes the room the modal leaves between its header and
// footer, whole and centred, also for a portrait photo on a wide screen.
export const picture = style({
  display: "flex",
  blockSize: "100%",
  minBlockSize: 0,
  // Vertical scrolling stays with the browser; sideways is a swipe.
  touchAction: "pan-y",
});

export const actions = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: vars.space.element.compact,
  inlineSize: "100%",
});

// Pushes what follows to the end of the row.
export const spacer = style({
  flex: 1,
});
