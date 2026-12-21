import { style } from "@vanilla-extract/css";

// Hidden by clipping, not display: none, so bots that skip hidden fields
// still fill it.
export const honeypot = style({
  position: "absolute",
  width: 1,
  height: 1,
  margin: 0,
  padding: 0,
  overflow: "hidden",
  clipPath: "inset(50%)",
  whiteSpace: "nowrap",
});
