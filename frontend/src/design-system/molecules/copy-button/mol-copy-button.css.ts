import { style } from "@vanilla-extract/css";

// The announcement is read by assistive technology but not shown: the
// button's own label already shows the outcome.
export const announcement = style({
  position: "absolute",
  width: 1,
  height: 1,
  overflow: "hidden",
  clipPath: "inset(50%)",
  whiteSpace: "nowrap",
});
