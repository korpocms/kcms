import { globalStyle, style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

export const form = style({
  display: "flex",
  flexDirection: "column",
  alignItems: "stretch",
  gap: vars.space.stack.loose,
  width: "100%",
  maxWidth: vars.size.content.narrow,
  marginInline: "auto",
});

export const heading = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.tight,
});

export const fields = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.element.relaxed,
});

// The submit button sits at the end, secondary actions before it; on
// narrow widths the buttons wrap and stay at the end.
export const actions = style({
  display: "flex",
  flexWrap: "wrap",
  justifyContent: "flex-end",
  alignItems: "center",
  gap: vars.space.element.regular,
});

export const row = style({
  display: "flex",
  flexWrap: "wrap",
  gap: vars.space.element.relaxed,
});

// Each field takes an equal share of the row while the row is at least as
// wide as a narrow column. Below that the basis exceeds the row, so each
// field takes a row of its own; above it the basis is negative, taken as 0.
globalStyle(`${row} > *`, {
  flex: `1 1 calc((${vars.size.content.narrow} - 100%) * 999)`,
  minWidth: 0,
});
