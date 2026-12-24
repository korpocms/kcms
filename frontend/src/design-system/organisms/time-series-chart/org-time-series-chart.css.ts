import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// The title with the switch between chart and table, the name of the
// values above the value axis, then the chart or the table, and the
// legend below the chart.
export const chart = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.regular,
  minWidth: 0,
});

export const header = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  flexWrap: "wrap",
  gap: vars.space.element.compact,
});

export const table = style({
  maxHeight: vars.size.content.narrow,
  overflow: "auto",
});

export const legend = style({
  display: "flex",
  flexWrap: "wrap",
  columnGap: vars.space.element.relaxed,
  rowGap: vars.space.stack.tight,
  margin: 0,
  padding: 0,
  listStyle: "none",
});

export const legendEntry = style({
  display: "flex",
  alignItems: "center",
  gap: vars.space.stack.regular,
});
