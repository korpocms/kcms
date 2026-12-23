import { style } from "@vanilla-extract/css";

// As tall as its series; the container limits the height and scrolls.
export const list = style({
  display: "flex",
  flexDirection: "column",
  margin: 0,
  padding: 0,
  listStyle: "none",
});
