import { style } from "@vanilla-extract/css";

// Long names wrap instead of widening the sidebar.
export const lines = style({
  display: "flex",
  flexDirection: "column",
  minInlineSize: 0,
  overflowWrap: "anywhere",
});
